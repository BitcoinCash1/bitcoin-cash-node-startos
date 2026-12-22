import { sdk } from './sdk'
import {
  chainDataDirectories,
  NETWORKS,
  networkDataVolumePath,
  peerListFile,
} from './utils'

const excludedNetworkEntries = [
  ...chainDataDirectories,
  peerListFile,
  'banlist.dat',
  'fee_estimates.dat',
  'mempool.dat',
  'debug.log',
]

export const { createBackup, restoreInit } = sdk.setupBackups(async () =>
  sdk.Backups.ofVolumes('main').setOptions({
    // Wallet directories can have the same names as chain data.
    exclude: NETWORKS.flatMap((network) =>
      excludedNetworkEntries.map((entry) =>
        networkDataVolumePath(network, entry),
      ),
    ),
  }),
)
