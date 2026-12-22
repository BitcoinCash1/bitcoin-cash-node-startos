import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import { NETWORKS } from '../utils'

const defaultNetwork = 'mainnet'

export const shape = z.looseObject({
  rpcUser: z.string().catch('bitcoincashd'),
  rpcPassword: z.string().catch(''),
  txindex: z.boolean().catch(true),
  zmqEnabled: z.boolean().catch(true),
  network: z.enum(NETWORKS).catch(defaultNetwork),
  initialized: z.boolean().catch(false),
  reindexBlockchain: z.boolean().catch(false),
  reindexChainstate: z.boolean().catch(false),
  fullySynced: z.boolean().catch(false),
})

export const storeJson = FileHelper.json(
  {
    base: sdk.volumes.main,
    subpath: '/store.json',
  },
  shape,
)

export async function readNetwork() {
  const network = await storeJson.read((store) => store.network).once()
  return network ?? defaultNetwork
}
