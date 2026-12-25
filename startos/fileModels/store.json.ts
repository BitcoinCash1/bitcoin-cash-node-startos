import { FileHelper, T, z } from '@start9labs/start-sdk'
import { randomUUID } from 'node:crypto'
import { sdk } from '../sdk'
import { NETWORKS } from '../utils'

const defaultNetwork = 'mainnet'

const reindexRequest = z.looseObject({
  id: z.string(),
  kind: z.enum(['blockchain', 'chainstate']),
})

type ReindexKind = z.infer<typeof reindexRequest>['kind']

export const shape = z.looseObject({
  rpcUser: z.string().catch('bitcoincashd'),
  rpcPassword: z.string().catch(''),
  txindex: z.boolean().catch(true),
  zmqEnabled: z.boolean().catch(true),
  network: z.enum(NETWORKS).catch(defaultNetwork),
  initialized: z.boolean().catch(false),
  reindex: reindexRequest.nullable().catch(null),
  fullySynced: z.boolean().catch(false),
})

export const storeJson = FileHelper.json(
  {
    base: sdk.volumes.main,
    subpath: '/store.json',
  },
  shape,
)

export function newReindexRequest(kind: ReindexKind) {
  return { id: randomUUID(), kind }
}

export async function requestReindex(effects: T.Effects, kind: ReindexKind) {
  await storeJson.update(effects, (current) => ({
    ...(current ?? shape.parse({})),
    reindex: newReindexRequest(
      current?.reindex?.kind === 'blockchain' ? 'blockchain' : kind,
    ),
    fullySynced: false,
  }))
  await effects.restart()
}

export async function readNetwork() {
  const network = await storeJson.read((store) => store.network).once()
  return network ?? defaultNetwork
}
