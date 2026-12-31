import { bchnImageId } from '../manifest'
import { sdk } from '../sdk'
import { i18n } from '../i18n'
import { readNetwork } from '../fileModels/store.json'
import {
  chainDataDirectories,
  mainMounts,
  NETWORKS,
  networkDataVolumePath,
  rootDir,
} from '../utils'

const { InputSpec, Value } = sdk

const inputSpec = InputSpec.of({
  networks: Value.multiselect({
    name: i18n('Networks To Delete'),
    description: i18n(
      'Removes blocks, chainstate, and indexes for the selected networks. Wallets and mainnet data are kept. Switch away from a network before deleting its data.\n- Testnet3: the legacy public test network\n- Testnet4: the lighter public test network\n- Scalenet: the high-throughput test network\n- Chipnet: the upgrade (CHIP) staging network\n- Regtest: the local test chain',
    ),
    warning: i18n(
      'This permanently deletes blockchain data for the selected networks. Wallets and mainnet data are kept.',
    ),
    default: [],
    minLength: 0,
    maxLength: null,
    values: {
      testnet3: i18n('Testnet3'),
      testnet4: i18n('Testnet4'),
      scalenet: i18n('Scalenet'),
      chipnet: i18n('Chipnet'),
      regtest: i18n('Regtest'),
    },
  }),
})

export const deleteTestNetworkData = sdk.Action.withInput(
  'delete-test-network-data',
  async ({ effects: _effects }) => ({
    name: i18n('Delete Test Network Data'),
    description: i18n(
      'Delete blockchain data for one or more test networks (Testnet3, Testnet4, Scalenet, Chipnet, Regtest). This frees disk space without touching mainnet.',
    ),
    warning: i18n(
      'Blocks, chainstate, and indexes will be permanently deleted. Wallets and mainnet data are kept.',
    ),
    allowedStatuses: 'only-stopped' as const,
    group: i18n('Maintenance'),
    visibility: 'enabled' as const,
  }),
  inputSpec,
  async ({ effects: _effects }) => ({ networks: [] }),
  async ({ effects, input }) => {
    const selected = input.networks ?? []
    const networks = NETWORKS.filter(
      (network) => network !== 'mainnet' && selected.includes(network),
    )
    if (networks.length === 0) {
      return {
        version: '1' as const,
        title: i18n('Nothing to Delete'),
        message: i18n('No networks were selected.'),
        result: null,
      }
    }
    const network = await readNetwork()
    if (networks.some((candidate) => candidate === network)) {
      return {
        version: '1' as const,
        title: i18n('Cannot Delete Selected Network'),
        message: i18n(
          'Switch from ${network} to a different network before deleting its data.',
          { network },
        ),
        result: null,
      }
    }
    const paths = networks.flatMap((network) =>
      chainDataDirectories.map(
        (directory) => `${rootDir}${networkDataVolumePath(network, directory)}`,
      ),
    )
    await sdk.SubContainer.withTemp(
      effects,
      { imageId: bchnImageId },
      mainMounts,
      'delete-test-net-data',
      async (sub) => {
        await sub.execFail(['rm', '-rf', ...paths], { timeout: null })
      },
    )
    return {
      version: '1' as const,
      title: i18n('Test Network Data Deleted'),
      message: i18n(
        'Cleared blockchain data for ${networks}. Wallets and mainnet data were kept.',
        { networks: networks.join(', ') },
      ),
      result: null,
    }
  },
)
