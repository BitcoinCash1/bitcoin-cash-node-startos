import { utils } from '@start9labs/start-sdk'
import { socksHostId, socksPort } from 'tor-startos/startos/utils'
import { sdk } from './sdk'
import {
  rootDir,
  networkPorts,
  networkFlag,
  confSection,
  Network,
  GetBlockchainInfo,
  GetPeerInfo,
  mainMounts,
} from './utils'
import { bitcoinConfFile } from './fileModels/bitcoin.conf'
import { storeJson } from './fileModels/store.json'

export { mainMounts }

export const main = sdk.setupMain(async ({ effects }) => {
  /**
   * ======================== Setup ========================
   */

  // Read bitcoin.conf (watch for changes — restarts on change)
  const bitcoinConf = await bitcoinConfFile.read().const(effects)

  // Read network and credentials from store
  const store = await storeJson.read().once()
  const network: Network = store?.network ?? 'mainnet'
  const rpcUser = store?.rpcUser ?? 'bitcoincashd'
  const rpcPassword = store?.rpcPassword ?? ''
  const { rpc: rpcPort, peer: peerPort } = networkPorts[network]
  const netFlag = networkFlag[network]
  const netLabel = network.charAt(0).toUpperCase() + network.slice(1)

  console.log('Starting Bitcoin Cash Node (BCHN)!')

  // `sync-progress` clears these, not the start: see `clearReindexFlags`
  let reindexBlockchain = store?.reindexBlockchain ?? false
  let reindexChainstate = store?.reindexChainstate ?? false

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

  const externalip: (string | undefined)[] =
    ((bitcoinConf?.raw as Record<string, unknown> | undefined)?.externalip as
      | (string | undefined)[]
      | undefined) ?? []

  // ── Tor mode selection ─────────────────────────────────────────────────────
  // tor-startos exposes SOCKS5 on TCP 9050 but its control interface is a
  // Unix socket (/var/lib/tor/control.sock), not TCP 9051. BCHN's
  // `-listenonion=1` (default when listening) tries 127.0.0.1:9051 inside the
  // BCHN container and fails silently — explicitly disable it. Inbound .onion
  // is published via the Tor service's URL plugin attached to the Peer interface.
  //
  // When the user restricts Allowed Networks to Tor only, route everything via
  // SOCKS so clearnet DNS-seed / addrman fallbacks don't leak the node IP.
  const torOnly = onlynetList.length === 1 && onlynetList[0] === 'onion'

  // BCHN prefers what a user wrote in the network's own section of bitcoin.conf
  // to the form's values at the top. Only on mainnet does it take peers and
  // wallets from both. An argument would replace the section or add to it.
  const raw = (bitcoinConf?.raw ?? {}) as Record<string, unknown>
  const section = confSection[network]
  const inSection = (option: string) =>
    (raw[section] as Record<string, unknown> | undefined)?.[option] !==
      undefined || raw[`${section}.${option}`] !== undefined

  // On a test network, wallets from the form are arguments (see below), with two
  // exceptions. BCHN exits on a wallet it gets twice, and it may have the same
  // one from where the ini library does not look: an included file, or below a
  // header like `[chip] # mine`. And with `walletdir`, a name is the same file on
  // every network: a wallet that has followed a test network has lost its place
  // on mainnet.
  const passWallets =
    network !== 'mainnet' &&
    !inSection('wallet') &&
    raw.includeconf === undefined &&
    !Object.keys(raw).some((key) => key.startsWith('[')) &&
    (raw.walletdir === undefined || inSection('walletdir'))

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
    // bitcoin.conf has the command in quotes, which BCHN does not undo. The
    // argument wins over the file.
    ...(bitcoinConf?.blocknotify && !inSection('blocknotify')
      ? [`-blocknotify=${bitcoinConf.blocknotify}`]
      : []),
    // On a test network, BCHN refuses to start with a peer or a wallet that is
    // only at the top of bitcoin.conf. On mainnet it refuses a wallet that is
    // both there and an argument. A peer may be both, and an IPv6 one has to be:
    // the library writes it in quotes, which BCHN does not undo.
    ...(network !== 'mainnet' && inSection('addnode')
      ? []
      : (bitcoinConf?.addnode ?? [])
    ).map((peer) => `-addnode=${peer}`),
    // A full path is the same file on every network too. `wallet.dat` is the
    // default wallet: as a name, BCHN makes a folder of it, and once the entry
    // is gone it takes that folder for a corrupt default wallet.
    ...(passWallets ? (bitcoinConf?.wallet ?? []) : [])
      .filter((name) => name && !name.startsWith('/'))
      .map((name) => `-wallet=${name === 'wallet.dat' ? '' : name}`),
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

  // Helper: run JSON-RPC call via bitcoin-cli
  async function rpcCall(method: string, ...params: unknown[]) {
    return nodeSub.exec([...bitcoinCli, method, ...params.map(String)])
  }

  // A reindex switch starts the rebuild over on every launch, so it goes as soon
  // as BCHN can continue without it. For the chainstate that is when the RPC
  // answers. For the blockchain, the scan of the block files must be over and
  // the new block index on disk. BCHN connects blocks after the scan, but a peer
  // can make it start earlier, so the header count must have stopped growing
  // too. It saves the index much later; gettxoutsetinfo saves it at once, and is
  // quick while there are few coins.
  let lastHeaders = -1
  async function clearReindexFlags({ blocks, headers }: GetBlockchainInfo) {
    if (!reindexBlockchain && !reindexChainstate) return
    if (reindexBlockchain) {
      const scanning = blocks === 0 || headers !== lastHeaders
      lastHeaders = headers
      if (scanning) return
      const saved = await nodeSub.exec(
        [...bitcoinCli, 'gettxoutsetinfo', 'none'],
        { timeout: null },
      )
      if (saved.exitCode !== 0) return
    }
    await storeJson.merge(effects, {
      reindexBlockchain: false,
      reindexChainstate: false,
    })
    reindexBlockchain = false
    reindexChainstate = false
  }

  /**
   * ======================== Daemons ========================
   */

  const excludedByOnlynet = () => ({
    result: 'disabled' as const,
    message: 'Excluded by onlynet',
  })

  return sdk.Daemons.of(effects)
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
          return [
            'bitcoind',
            ...daemonArgs,
            ...(reindexBlockchain ? ['-reindex'] : []),
            ...(reindexChainstate ? ['-reindex-chainstate'] : []),
          ]
        },
        // BCHN flushes its databases on exit; a shorter timeout corrupts
        // chainstate on a slow disk.
        sigtermTimeout: 300_000,
      },
      ready: {
        display: 'RPC',
        fn: async () => {
          try {
            const res = await rpcCall('getrpcinfo')
            return res.exitCode === 0
              ? { message: 'BCHN RPC Interface is ready', result: 'success' }
              : {
                  message: 'The BCHN RPC Interface is not ready',
                  result: 'starting',
                }
          } catch {
            return {
              message: 'The BCHN RPC Interface is not ready',
              result: 'starting',
            }
          }
        },
      },
      requires: ['nocow'],
    })
    .addHealthCheck('sync-progress', {
      ready: {
        display: 'Blockchain Sync',
        trigger: sdk.trigger.statusTrigger(30_000, {
          starting: 5_000,
          failure: 5_000,
        }),
        fn: async () => {
          try {
            const res = await rpcCall('getblockchaininfo')
            if (res.exitCode !== 0)
              return { message: 'Waiting for sync info', result: 'loading' }
            const stdout = res.stdout.toString()
            const info: GetBlockchainInfo = JSON.parse(stdout)
            await clearReindexFlags(info)
            const pct = info.verificationprogress * 100
            // Only "syncing" while genuinely behind. On regtest (and a node at
            // the tip) initialblockdownload can stay true with verificationprogress
            // already at 1.0 — reporting "Syncing 100%" there is nonsense.
            if (info.initialblockdownload && pct < 99.99) {
              return {
                message: `Syncing blocks...${pct.toFixed(2)}% (${netLabel})`,
                result: 'loading',
              }
            }
            return {
              message: `Synced — block ${info.blocks}${info.pruned ? ' (pruned)' : ''} (${netLabel})`,
              result: 'success',
            }
          } catch {
            return { message: 'Waiting for sync info', result: 'loading' }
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
        display: 'Peer Connections',
        trigger: sdk.trigger.statusTrigger(30_000, {
          starting: 5_000,
          failure: 5_000,
        }),
        fn: async () => {
          try {
            const res = await rpcCall('getpeerinfo')
            if (res.exitCode !== 0)
              return { message: 'Unable to query peers', result: 'loading' }
            const stdout = res.stdout.toString()
            const peers: GetPeerInfo = JSON.parse(stdout)
            const count = peers.length
            if (count === 0)
              return {
                message:
                  'No peers connected — node may be starting up or isolated',
                result: 'loading',
              }
            if (count < 3)
              return {
                message: `Only ${count} peer(s) connected — network connectivity may be limited`,
                result: 'loading',
              }
            const inbound = peers.filter((p) => p.inbound).length
            return {
              message: `${count} peers (${count - inbound} outbound, ${inbound} inbound)`,
              result: 'success',
            }
          } catch {
            return { message: 'Unable to query peers', result: 'loading' }
          }
        },
      },
      requires: ['primary'],
    })
    .addHealthCheck('tor', {
      ready: {
        display: 'Tor',
        fn: () => {
          if (!torInstalled)
            return {
              result: 'disabled' as const,
              message: 'Tor is not installed',
            }
          if (!torRunning)
            return {
              result: 'disabled' as const,
              message: 'Tor is not running',
            }
          if (onlynetActive && !onlynetList.includes('onion'))
            return excludedByOnlynet()
          return {
            result: 'success' as const,
            message: externalip.some((ip) => ip?.includes('.onion'))
              ? 'Inbound and outbound connections'
              : 'Outbound only. Add an onion address to enable inbound.',
          }
        },
      },
      requires: [],
    })
    .addHealthCheck('clearnet', {
      ready: {
        display: 'Clearnet',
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
              ? 'Inbound and outbound connections'
              : 'Outbound only. Publish an IP address to enable inbound.',
          }
        },
      },
      requires: [],
    })
})
