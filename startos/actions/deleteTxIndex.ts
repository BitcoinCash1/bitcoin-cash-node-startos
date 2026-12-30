import { bchnImageId } from '../manifest'
import { sdk } from '../sdk'
import { readNetwork } from '../fileModels/store.json'
import { rootDir, mainMounts, networkDataVolumePath } from '../utils'

export const deleteTxIndex = sdk.Action.withoutInput(
  'delete-tx-index',
  async ({ effects: _effects }) => ({
    name: 'Delete Transaction Index',
    description:
      'Delete a corrupted transaction index for the selected network. It rebuilds on the next startup if the transaction index is enabled.',
    warning:
      'The transaction index will be deleted. If txindex is enabled, it will be rebuilt on startup (this can take hours).',
    allowedStatuses: 'only-stopped' as const,
    group: 'Maintenance',
    visibility: 'enabled' as const,
  }),
  async ({ effects }) => {
    const network = await readNetwork()
    const index = networkDataVolumePath(network, 'indexes/txindex/')
    await sdk.SubContainer.withTemp(
      effects,
      { imageId: bchnImageId },
      mainMounts,
      'delete-txindex',
      async (sub) => {
        await sub.execFail(['rm', '-rf', `${rootDir}${index}`], {
          timeout: null,
        })
      },
    )
    return {
      version: '1' as const,
      title: 'Transaction Index Deleted',
      message: `Restart with the transaction index enabled to rebuild it for ${network}.`,
      result: null,
    }
  },
)
