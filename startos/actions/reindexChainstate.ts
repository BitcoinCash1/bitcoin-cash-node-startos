import { sdk } from '../sdk'
import { bitcoinConfFile } from '../fileModels/bitcoin.conf'
import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'

// BCHN needs every block for this. On a pruned node it would empty the
// chainstate and then wait for the deleted blocks without end.
const prunedReason = i18n(
  'A Prune Target is set. Only Reindex Blockchain can rebuild the chainstate then.',
)

const pruning = bitcoinConfFile.read((conf) => !!conf.prune)

export const reindexChainstate = sdk.Action.withoutInput(
  'reindex-chainstate',
  async ({ effects }) => ({
    name: i18n('Reindex Chainstate'),
    description: i18n(
      'Rebuild the UTXO chainstate from the existing block index without re-downloading blocks. Faster than a full reindex. Use this if the chainstate is corrupted but blocks are intact.',
    ),
    warning: i18n(
      'This process rebuilds the chainstate database and can take several hours. The node will restart automatically.',
    ),
    allowedStatuses: 'any' as const,
    group: i18n('Maintenance'),
    visibility: (await pruning.const(effects))
      ? { disabled: prunedReason }
      : ('enabled' as const),
  }),
  async ({ effects }) => {
    // A task can run an action that is disabled in the list
    if (await pruning.once()) throw new Error(prunedReason)

    await storeJson.merge(effects, {
      reindexChainstate: true,
      fullySynced: false,
    })
    await effects.restart()
    return null
  },
)
