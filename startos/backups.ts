import { sdk } from './sdk'

// Unanchored, so each pattern matches at the volume root (mainnet) and inside
// every other network's directory (testnet3/, chipnet/ and so on). Wallet
// files (wallet.dat or wallets/) stay in the backup.
export const { createBackup, restoreInit } = sdk.setupBackups(async () =>
  sdk.Backups.ofVolumes('main').setOptions({
    exclude: [
      'blocks/',
      'chainstate/',
      'indexes/',
      'peers.dat',
      'banlist.dat',
      'fee_estimates.dat',
      'mempool.dat',
      'debug.log',
    ],
  }),
)
