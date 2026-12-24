import { sdk } from '../../sdk'
import { storeJson } from '../../fileModels/store.json'
import { i18n } from '../../i18n'

const { InputSpec, Value } = sdk

const networkSpec = InputSpec.of({
  network: Value.select({
    name: i18n('Network'),
    description: i18n(
      'Each network keeps its own blockchain data on disk.\n- Mainnet: the live Bitcoin Cash network\n- Testnet3: the legacy public test network\n- Testnet4: the lighter public test network\n- Scalenet: the public test network for high transaction throughput\n- Chipnet: the public test network where upcoming protocol upgrades (CHIPs) activate early\n- Regtest: a private chain on this server only, for local testing',
    ),
    warning: i18n(
      'The node restarts on the new network and syncs it, from scratch if it has no data for that network yet. Data for every other network stays on disk.',
    ),
    values: {
      mainnet: i18n('Mainnet'),
      testnet3: i18n('Testnet3 (legacy test network)'),
      testnet4: i18n('Testnet4 (light-weight test network)'),
      scalenet: i18n('Scalenet (high-throughput test network)'),
      chipnet: i18n('Chipnet (upgrade / CHIP staging)'),
      regtest: i18n('Regtest (local testing only)'),
    },
    default: 'mainnet',
  }),
})

export const networkConfig = sdk.Action.withInput(
  'network-config',
  async ({ effects }) => ({
    name: i18n('Network'),
    description: i18n(
      'Select the Bitcoin Cash network. RPC and P2P ports adjust automatically for the selected network.',
    ),
    warning: i18n(
      'Changing the network requires a node restart. RPC and P2P ports will change to match the selected network.',
    ),
    allowedStatuses: 'any',
    group: i18n('Configuration'),
    visibility: 'enabled',
  }),
  networkSpec,
  async ({ effects }) => {
    const store = await storeJson.read().once()
    return { network: store?.network ?? 'mainnet' }
  },
  async ({ effects, input }) => {
    const store = await storeJson.read().once()
    const current = store?.network ?? 'mainnet'
    const next = input.network

    if (current === next) {
      return {
        version: '1' as const,
        title: i18n('Network Unchanged'),
        message: i18n('BCHN is already configured for ${next}.', { next }),
        result: null,
      }
    }

    // A pending reindex was meant for the network we leave
    await storeJson.merge(effects, {
      network: next,
      fullySynced: false,
      reindexBlockchain: false,
      reindexChainstate: false,
    })
    await effects.restart()

    return {
      version: '1' as const,
      title: i18n('Network Updated'),
      message: i18n(
        'Switched BCHN from ${current} to ${next}. Restarting automatically.',
        { current, next },
      ),
      result: null,
    }
  },
)
