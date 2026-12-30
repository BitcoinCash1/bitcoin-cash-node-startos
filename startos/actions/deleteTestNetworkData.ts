import { bchnImageId } from '../manifest'
import { sdk } from '../sdk'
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
    name: 'Networks To Delete',
    description:
      'Removes blocks, chainstate, and indexes for the selected networks. Wallets and mainnet data are kept. Switch away from a network before deleting its data.\n- Testnet3: the legacy public test network\n- Testnet4: the lighter public test network\n- Scalenet: the high-throughput test network\n- Chipnet: the upgrade (CHIP) staging network\n- Regtest: the local test chain',
    warning:
      'This permanently deletes blockchain data for the selected networks. Wallets and mainnet data are kept.',
    default: [],
    minLength: 0,
    maxLength: null,
    values: {
      testnet3: 'Testnet3',
      testnet4: 'Testnet4',
      scalenet: 'Scalenet',
      chipnet: 'Chipnet',
      regtest: 'Regtest',
    },
  }),
})

export const deleteTestNetworkData = sdk.Action.withInput(
  'delete-test-network-data',
  async ({ effects: _effects }) => ({
    name: 'Delete Test Network Data',
    description:
      'Delete blockchain data for one or more test networks (Testnet3, Testnet4, Scalenet, Chipnet, Regtest). This frees disk space without touching mainnet.',
    warning:
      'Blocks, chainstate, and indexes will be permanently deleted. Wallets and mainnet data are kept.',
    allowedStatuses: 'only-stopped' as const,
    group: 'Maintenance',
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
        title: 'Nothing to Delete',
        message: 'No networks were selected.',
        result: null,
      }
    }
    const network = await readNetwork()
    if (networks.some((candidate) => candidate === network)) {
      return {
        version: '1' as const,
        title: 'Cannot Delete Selected Network',
        message: `Switch from ${network} to a different network before deleting its data.`,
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
      title: 'Test Network Data Deleted',
      message: `Cleared blockchain data for ${networks.join(', ')}. Wallets and mainnet data were kept.`,
      result: null,
    }
  },
)
