import { T } from '@start9labs/start-sdk'
import { sdk } from './sdk'

export const rootDir = '/data'

// ── Interface IDs ─────────────────────────────────────────────────────────────
export const rpcInterfaceId = 'rpc'
export const peerInterfaceId = 'peer'

export const peerHostId = 'peer'

// ── Network types ─────────────────────────────────────────────────────────────
// BCHN supports six networks: mainnet, testnet3, testnet4, scalenet, chipnet, regtest.
// We override -rpcport / -port on the BCHN CLI so the daemon's network-default
// ports never clash with our internal ZMQ ports (28332-28335). testnet4's BCHN
// default p2p/rpc is 28333/28332 — we explicitly remap to 28342/28343 below.
export const NETWORKS = [
  'mainnet',
  'testnet3',
  'testnet4',
  'scalenet',
  'chipnet',
  'regtest',
] as const
export type Network = (typeof NETWORKS)[number]

export const chainDataDirectories = [
  'blocks/',
  'chainstate/',
  'indexes/',
] as const
export const peerListFile = 'peers.dat'

/** A path rooted at the main volume. */
export function networkDataVolumePath(network: Network, entry: string) {
  return network === 'mainnet' ? `/${entry}` : `/${network}/${entry}`
}

export const networkPorts: Record<Network, { rpc: number; peer: number }> = {
  mainnet: { rpc: 8332, peer: 8333 },
  testnet3: { rpc: 18332, peer: 18333 },
  testnet4: { rpc: 28342, peer: 28343 }, // remapped from BCHN default 28332/28333 to avoid ZMQ collision
  scalenet: { rpc: 38332, peer: 38333 },
  chipnet: { rpc: 48332, peer: 48333 },
  regtest: { rpc: 18443, peer: 18444 },
}

export const networkFlag: Record<Network, string | null> = {
  mainnet: null,
  testnet3: '-testnet',
  testnet4: '-testnet4',
  scalenet: '-scalenet',
  chipnet: '-chipnet',
  regtest: '-regtest',
}

/** BCHN's name for each network's own section of bitcoin.conf, e.g. `[chip]`. */
export const confSection: Record<Network, string> = {
  mainnet: 'main',
  testnet3: 'test',
  testnet4: 'test4',
  scalenet: 'scale',
  chipnet: 'chip',
  regtest: 'regtest',
}

export const rpcPort = networkPorts.mainnet.rpc
export const peerPort = networkPorts.mainnet.peer

// ── ZMQ — block / tx notifications (28332 / 28333) ───────────────────────────
export const zmqPort = 28332
export const zmqPortTx = 28333

export const zmqBundle: Record<string, string> = {
  zmqpubrawblock: `tcp://0.0.0.0:${zmqPort}`,
  zmqpubhashblock: `tcp://0.0.0.0:${zmqPort}`,
  zmqpubrawtx: `tcp://0.0.0.0:${zmqPortTx}`,
  zmqpubhashtx: `tcp://0.0.0.0:${zmqPortTx}`,
}

// ── ZMQ — DSP notifications (28334 / 28335) — always on ──────────────────────
export const zmqPortDspHash = 28334
export const zmqPortDspRaw = 28335

export const dspZmqBundle: Record<string, string> = {
  zmqpubhashds: `tcp://0.0.0.0:${zmqPortDspHash}`,
  zmqpubrawds: `tcp://0.0.0.0:${zmqPortDspRaw}`,
}

// ── RPC response types ────────────────────────────────────────────────────────
export type GetBlockchainInfo = {
  blocks: number
  headers: number
  verificationprogress: number
  initialblockdownload: boolean
  pruned: boolean
}

export type GetPeerInfo = Array<{
  id: number
  addr: string
  subver: string
  inbound: boolean
  synced_blocks: number
}>

export type GetNetworkInfo = {
  version: number
  subversion: string
  connections: number
  connections_in: number
  connections_out: number
  networkactive: boolean
  localaddresses: Array<{ address: string; port: number; score: number }>
}

export type GetMempoolInfo = {
  size: number
  bytes: number
  usage: number
  maxmempool: number
  mempoolminfee: number
}

export const mainMounts = sdk.Mounts.of().mountVolume({
  volume: sdk.volumes.main,
  subpath: null,
  mountpoint: rootDir,
  readonly: false,
})

export function isOnionAddress(address: string | undefined) {
  return /\.onion(?::\d+)?$/i.test(address ?? '')
}

/** The onion addresses the Tor service publishes for the Peer interface. */
export function peerOnions(effects: T.Effects) {
  return sdk.host.getOwn(
    effects,
    peerHostId,
    (host) =>
      Object.values(host?.bindings ?? {})
        .flatMap((binding) => Object.values(binding.interfaces))
        .find((iface) => iface.id === peerInterfaceId)
        ?.addressInfo.public.filter({ pluginId: 'tor' })
        .format('hostname-info')
        .map(({ hostname, port }) =>
          port === null ? hostname : `${hostname}:${port}`,
        )
        .sort() ?? [],
  )
}
