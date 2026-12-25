import { utils } from '@start9labs/start-sdk'
import { socksHostId, socksPort } from 'tor-startos/startos/utils'
import { sdk } from './sdk'
import {
  rootDir,
  networkPorts,
  networkFlag,
  Network,
  GetBlockchainInfo,
  GetPeerInfo,
  mainMounts,
  peerOnions,
} from './utils'
import {
  bitcoinConfArgs,
  bitcoinConfFile,
  onionArgs,
  quotedBlockNotify,
} from './fileModels/bitcoin.conf'
import { storeJson } from './fileModels/store.json'
import { i18n } from './i18n'

export { mainMounts }

export const main = sdk.setupMain(async ({ effects }) => {
  /**
   * ======================== Setup ========================
   */

  // Read bitcoin.conf (watch for changes — restarts on change)
  const bitcoinConf = await bitcoinConfFile.read().const(effects)
  const blocknotify = await quotedBlockNotify.const(effects)

  // Read network and credentials from store
  const store = await storeJson.read().once()
  const network: Network = store?.network ?? 'mainnet'
  const rpcUser = store?.rpcUser ?? 'bitcoincashd'
  const rpcPassword = store?.rpcPassword ?? ''
  const { rpc: rpcPort, peer: peerPort } = networkPorts[network]
  const netFlag = networkFlag[network]
  const netLabel = network.charAt(0).toUpperCase() + network.slice(1)

  console.log(i18n('Starting Bitcoin Cash Node (BCHN)!'))

  let pendingReindex = store?.reindex ?? null
  const reindexFlags = {
    blockchain: '-reindex',
    chainstate: '-reindex-chainstate',
  }
  let reindexFlag = pendingReindex ? reindexFlags[pendingReindex.kind] : null
  let launch = 0

  const torBridge = sdk.host.getBridgeAddress(effects, {
    packageId: 'tor',
    hostId: socksHostId,
    internalPort: socksPort,
    fallbackPort: socksPort,
  })
  // Only an assigned port change restarts BCHN when the Tor binding changes.
  const torPort = await utils.Watchable.combine(
    effects,
    [torBridge],
    ([address]) => new URL(`socks5://${address}`).port,
  ).const()
  // BCHN requires a numeric proxy host when DNS is disabled.
  const torSocks = `${await sdk.getOsIp(effects)}:${torPort}`

  // Track Tor install/run state dynamically for the health check (no restart)
  let torInstalled = false
  let torRunning = false
  sdk.getStatus(effects, { packageId: 'tor' }).onChange((status) => {
    torInstalled = status !== null
    torRunning = status?.desired.main === 'running'
    return { cancel: false }
  })

  const onlynetList: string[] = (
    [
      (bitcoinConf?.onlynet as string[] | string | undefined) ?? [],
    ] as string[][]
  )
    .flat()
    .filter(Boolean)
  const onlynetActive = onlynetList.length > 0
  const onionAllowed = !onlynetActive || onlynetList.includes('onion')

  const externalip: (string | undefined)[] =
    ((bitcoinConf?.raw as Record<string, unknown> | undefined)?.externalip as
      | (string | undefined)[]
      | undefined) ?? []

  // BCHN takes its own addresses only at startup, so a new or removed onion
  // address restarts it.
  const onions = await peerOnions(effects).const()

  // ── Tor mode selection ─────────────────────────────────────────────────────
  // tor-startos exposes SOCKS5 on TCP 9050 but its control interface is a
  // Unix socket (/var/lib/tor/control.sock), not TCP 9051. BCHN's
  // `-listenonion=1` (default when listening) tries 127.0.0.1:9051 inside the
  // BCHN container and fails silently — explicitly disable it. Inbound .onion
  // is published via the Tor service's URL plugin attached to the Peer interface,
  // and announced with -externalip.
  //
  // When the user restricts Allowed Networks to Tor only, route everything via
  // SOCKS so clearnet DNS-seed / addrman fallbacks don't leak the node IP.
  const torOnly = onlynetList.length === 1 && onlynetList[0] === 'onion'

  // ── Build command args ─────
  const daemonArgs: string[] = [
    `-conf=${rootDir}/bitcoin.conf`,
    `-datadir=${rootDir}`,
    `-rpcport=${rpcPort}`,
    `-port=${peerPort}`,
    `-rpcbind=0.0.0.0`,
    '-rpcallowip=0.0.0.0/0',
    ...(netFlag ? [netFlag] : []),
    `-onion=${torSocks}`,
    '-listenonion=0',
    ...(torOnly ? [`-proxy=${torSocks}`, '-dnsseed=0', '-dns=0'] : []),
    ...bitcoinConfArgs(bitcoinConf, network, blocknotify),
    ...(onionAllowed ? onionArgs(bitcoinConf, network, onions, torOnly) : []),
  ]

  const nodeSub = sdk.SubContainer.of(
    effects,
    { imageId: 'bitcoin-cash-node' },
    mainMounts,
    'node-sub',
  )

  const bitcoinCli = [
    'bitcoin-cli',
    `-rpcconnect=127.0.0.1`,
    `-rpcport=${rpcPort}`,
    `-rpcuser=${rpcUser}`,
    `-rpcpassword=${rpcPassword}`,
  ]

  // Helper: run JSON-RPC call via bitcoin-cli. Each call spawns a process in
  // the subcontainer, and under host load that spawn can fail transiently
  // while bitcoind is healthy, which left the health checks stuck on
  // "Starting". Retry the spawn a few times before reporting a failure.
  async function rpcCall(
    method: string,
    params: string[] = [],
    options?: { abort?: AbortSignal; timeout?: number | null },
  ) {
    let lastErr: unknown
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await nodeSub.exec([...bitcoinCli, method, ...params], options)
      } catch (err) {
        if (options?.abort?.aborted) throw err
        lastErr = err
        await new Promise((resolve) => setTimeout(resolve, 500))
      }
    }
    throw lastErr
  }

  async function checkpointReindex(signal: AbortSignal) {
    const request = pendingReindex
    if (!request) return true
    const invocation = launch
    const sameLaunch = () => !signal.aborted && launch === invocation
    if (reindexFlag && request.kind === 'blockchain') {
      // BCHN sets loaded only after the import thread connects the imported chain.
      const mempool = await rpcCall('getmempoolinfo', [], { abort: signal })
      if (!sameLaunch() || mempool.exitCode !== 0) return false
      if (JSON.parse(mempool.stdout.toString()).loaded !== true) return false
      const saved = await rpcCall(
        'gettxoutsetinfo',
        ['none', 'null', 'false'],
        {
          abort: signal,
          timeout: null,
        },
      )
      if (saved.exitCode !== 0) return false
    } else if (reindexFlag) {
      const ready = await rpcCall('getrpcinfo', [], { abort: signal })
      if (ready.exitCode !== 0) return false
    }
    if (!sameLaunch()) return false

    // A retry after the checkpoint must omit the switch during the store write.
    reindexFlag = null
    await storeJson.update(effects, (current) => {
      if (signal.aborted || !current || current.reindex?.id !== request.id)
        return null
      return { ...current, reindex: null }
    })
    if (signal.aborted) return false
    pendingReindex = null
    return true
  }

  /**
   * ======================== Daemons ========================
   */

  const excludedByOnlynet = () => ({
    result: 'disabled' as const,
    message: i18n('Excluded by onlynet'),
  })

  const daemons = sdk.Daemons.of(effects)
    .addOneshot('nocow', {
      subcontainer: null,
      exec: {
        fn: async () => {
          try {
            const mkdirRes = await nodeSub.exec(['mkdir', '-p', rootDir])
            if (mkdirRes.exitCode !== 0) {
              console.warn(
                `nocow: mkdir failed for ${rootDir}; continuing without chattr`,
              )
              return null
            }

            const chattrRes = await nodeSub.exec([
              'chattr',
              '-R',
              '+C',
              rootDir,
            ])
            if (chattrRes.exitCode !== 0) {
              console.warn(
                `nocow: chattr not applied for ${rootDir}; continuing startup`,
              )
            }
          } catch (err) {
            console.warn(
              'nocow: unable to set NoCOW attributes; continuing startup',
              err,
            )
          }
          return null
        },
      },
      requires: [],
    })
    .addDaemon('primary', {
      subcontainer: nodeSub,
      exec: {
        // Read again on every launch. With `fn`, a stop that arrives while the
        // SDK launches BCHN would not reach it.
        get command(): [string, ...string[]] {
          launch += 1
          return reindexFlag
            ? ['bitcoind', ...daemonArgs, reindexFlag]
            : ['bitcoind', ...daemonArgs]
        },
        // BCHN flushes its databases on exit; a shorter timeout corrupts
        // chainstate on a slow disk.
        sigtermTimeout: 300_000,
      },
      ready: {
        display: i18n('RPC'),
        fn: async () => {
          try {
            const res = await rpcCall('getrpcinfo')
            if (res.exitCode === 0)
              return {
                message: i18n('BCHN RPC Interface is ready'),
                result: 'success',
              }
            // Past its expiry date (see Software Expiry) BCHN keeps running
            // but answers every RPC call with "RPC is disabled".
            if (String(res.stderr).includes('RPC is disabled'))
              return {
                message: i18n(
                  'This BCHN release has expired and turned off its RPC. Update BCHN, or turn off Software Expiry in Node Settings.',
                ),
                result: 'failure',
              }
            return {
              message: i18n('The BCHN RPC Interface is not ready'),
              result: 'starting',
            }
          } catch {
            return {
              message: i18n('The BCHN RPC Interface is not ready'),
              result: 'starting',
            }
          }
        },
      },
      requires: ['nocow'],
    })
    .addHealthCheck('sync-progress', {
      ready: {
        display: i18n('Blockchain Sync'),
        trigger: sdk.trigger.statusTrigger(30_000, {
          starting: 5_000,
          failure: 5_000,
        }),
        fn: async () => {
          try {
            const res = await rpcCall('getblockchaininfo')
            if (res.exitCode !== 0)
              return {
                message: i18n('Waiting for sync info'),
                result: 'loading',
              }
            const stdout = res.stdout.toString()
            const info: GetBlockchainInfo = JSON.parse(stdout)
            const pct = info.verificationprogress * 100
            // Only "syncing" while genuinely behind. On regtest (and a node at
            // the tip) initialblockdownload can stay true with verificationprogress
            // already at 1.0 — reporting "Syncing 100%" there is nonsense.
            if (info.initialblockdownload && pct < 99.99) {
              return {
                message: i18n('Syncing blocks...${pct}% (${netLabel})', {
                  pct: pct.toFixed(2),
                  netLabel,
                }),
                result: 'loading',
              }
            }
            return {
              message: i18n('Synced — block ${blocks}${pruned} (${netLabel})', {
                blocks: String(info.blocks),
                pruned: info.pruned ? i18n(' (pruned)') : '',
                netLabel,
              }),
              result: 'success',
            }
          } catch {
            return { message: i18n('Waiting for sync info'), result: 'loading' }
          }
        },
      },
      requires: ['primary'],
    })
    .addOneshot('synced-true', {
      subcontainer: null,
      exec: {
        fn: async () => {
          const currentStore = await storeJson.read().once()
          if (!currentStore?.fullySynced) {
            await storeJson.merge(effects, { fullySynced: true })
          }
          return null
        },
      },
      requires: ['sync-progress'],
    })
    .addHealthCheck('peer-connections', {
      ready: {
        display: i18n('Peer Connections'),
        trigger: sdk.trigger.statusTrigger(30_000, {
          starting: 5_000,
          failure: 5_000,
        }),
        fn: async () => {
          try {
            const res = await rpcCall('getpeerinfo')
            if (res.exitCode !== 0)
              return {
                message: i18n('Unable to query peers'),
                result: 'loading',
              }
            const stdout = res.stdout.toString()
            const peers: GetPeerInfo = JSON.parse(stdout)
            const count = peers.length
            if (count === 0)
              return {
                message: i18n(
                  'No peers connected — node may be starting up or isolated',
                ),
                result: 'loading',
              }
            if (count < 3)
              return {
                message: i18n(
                  'Only ${count} peer(s) connected — network connectivity may be limited',
                  { count: String(count) },
                ),
                result: 'loading',
              }
            const inbound = peers.filter((p) => p.inbound).length
            return {
              message: i18n(
                '${count} peers (${outbound} outbound, ${inbound} inbound)',
                {
                  count: String(count),
                  outbound: String(count - inbound),
                  inbound: String(inbound),
                },
              ),
              result: 'success',
            }
          } catch {
            return { message: i18n('Unable to query peers'), result: 'loading' }
          }
        },
      },
      requires: ['primary'],
    })
    .addHealthCheck('tor', {
      ready: {
        display: i18n('Tor'),
        fn: () => {
          if (!torInstalled)
            return {
              result: 'disabled' as const,
              message: i18n('Tor is not installed'),
            }
          if (!torRunning)
            return {
              result: 'disabled' as const,
              message: i18n('Tor is not running'),
            }
          if (!onionAllowed) return excludedByOnlynet()
          return {
            result: 'success' as const,
            message: [...onions, ...externalip].some((ip) =>
              ip?.includes('.onion'),
            )
              ? i18n('Inbound and outbound connections')
              : i18n('Outbound only. Add an onion address to enable inbound.'),
          }
        },
      },
      requires: [],
    })
    .addHealthCheck('clearnet', {
      ready: {
        display: i18n('Clearnet'),
        fn: () => {
          if (
            onlynetActive &&
            !onlynetList.includes('ipv4') &&
            !onlynetList.includes('ipv6')
          )
            return excludedByOnlynet()
          return {
            result: 'success' as const,
            message: externalip.some((ip) => ip && !ip.includes('.onion'))
              ? i18n('Inbound and outbound connections')
              : i18n('Outbound only. Publish an IP address to enable inbound.'),
          }
        },
      },
      requires: [],
    })

  if (!pendingReindex) return daemons
  return daemons.addHealthCheck('reindex-checkpoint', {
    ready: {
      display: null,
      trigger: sdk.trigger.statusTrigger(30_000, {
        starting: 5_000,
        loading: 5_000,
      }),
      fn: async (signal) =>
        (await checkpointReindex(signal))
          ? { result: 'success', message: null }
          : { result: 'loading', message: 'Waiting for the reindex' },
    },
    requires: ['primary'],
  })
})
