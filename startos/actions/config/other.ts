import { sdk } from '../../sdk'
import { bitcoinConfFile, fullConfigSpec } from '../../fileModels/bitcoin.conf'
import { i18n } from '../../i18n'

export const otherConfig = sdk.Action.withInput(
  'other-config',
  async ({ effects: _effects }) => ({
    name: i18n('Node Settings'),
    description: i18n(
      'Indexes, pruning, ZeroMQ, mempool persistence, performance cache, and advanced options.',
    ),
    warning: null,
    allowedStatuses: 'any' as const,
    group: i18n('Configuration'),
    visibility: 'enabled' as const,
  }),
  fullConfigSpec.filter({
    txindex: true,
    prune: true,
    zmqEnabled: true,
    persistmempool: true,
    dbcache: true,
    dbbatchsize: true,
    blocknotify: true,
    wallet: true,
    expire: true,
  }),
  async ({ effects: _effects }) => bitcoinConfFile.read().once(),
  async ({ effects, input }) => {
    // If pruning is enabled, also clear txindex to avoid incompatibility
    if (input.prune && input.prune > 0) {
      await bitcoinConfFile.merge(effects, { ...input, txindex: false })
    } else {
      await bitcoinConfFile.merge(effects, input)
    }
  },
)
