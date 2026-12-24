import { sdk } from '../sdk'
import { requestReindex } from '../fileModels/store.json'

export const reindexBlockchain = sdk.Action.withoutInput(
  'reindex-blockchain',
  async ({ effects: _effects }) => ({
    name: 'Reindex Blockchain',
    description:
      'Delete the chainstate and re-verify every block from genesis. This is necessary if the chainstate database is corrupted. The node will restart automatically.',
    warning:
      'This process re-verifies the entire blockchain from scratch and can take many hours or days.',
    allowedStatuses: 'any' as const,
    group: 'Maintenance',
    visibility: 'enabled' as const,
  }),
  async ({ effects }) => {
    await requestReindex(effects, 'blockchain')
    return null
  },
)
