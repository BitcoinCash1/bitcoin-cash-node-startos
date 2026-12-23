import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import { NETWORKS } from '../utils'

// Exported so dependents and other node packages publishing `rpc/rpc.json`
// share one schema. Field names are part of the contract with dependents.
export const rpcShape = z.looseObject({
  network: z.enum(NETWORKS),
  fullySynced: z.boolean(),
  rpcUser: z.string(),
  rpcPassword: z.string(),
})
export type RpcJson = z.infer<typeof rpcShape>

// On the `public` volume, which dependent services mount read-only.
export const rpcJson = FileHelper.json(
  { base: sdk.volumes.public, subpath: '/rpc/rpc.json' },
  rpcShape,
)
