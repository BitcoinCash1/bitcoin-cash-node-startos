import { bchnImageId } from '../manifest'
import { sdk } from '../sdk'
import { i18n } from '../i18n'
import { readNetwork } from '../fileModels/store.json'
import { rootDir, mainMounts, networkDataVolumePath } from '../utils'

export const deleteTxIndex = sdk.Action.withoutInput(
  'delete-tx-index',
  async ({ effects: _effects }) => ({
    name: i18n('Delete Transaction Index'),
    description: i18n(
      'Delete a corrupted transaction index for the selected network. It rebuilds on the next startup if the transaction index is enabled.',
    ),
    warning: i18n(
      'The transaction index will be deleted. If txindex is enabled, it will be rebuilt on startup (this can take hours).',
    ),
    allowedStatuses: 'only-stopped' as const,
    group: i18n('Maintenance'),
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
      title: i18n('Transaction Index Deleted'),
      message: i18n(
        'Restart with the transaction index enabled to rebuild it for ${network}.',
        { network },
      ),
      result: null,
    }
  },
)
