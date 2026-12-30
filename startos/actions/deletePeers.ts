import { bchnImageId } from '../manifest'
import { sdk } from '../sdk'
import { readNetwork } from '../fileModels/store.json'
import {
  mainMounts,
  networkDataVolumePath,
  peerListFile,
  rootDir,
} from '../utils'

export const deletePeers = sdk.Action.withoutInput(
  'delete-peers',
  async ({ effects: _effects }) => ({
    name: 'Delete Peer List',
    description:
      'Reset the peer address database for the selected network. The node will rediscover peers on the next startup.',
    warning:
      'All known peer addresses will be lost. The node will need to rediscover peers on next startup, which may take a few minutes.',
    allowedStatuses: 'only-stopped' as const,
    group: 'Maintenance',
    visibility: 'enabled' as const,
  }),
  async ({ effects }) => {
    const network = await readNetwork()
    const peerList = networkDataVolumePath(network, peerListFile)
    await sdk.SubContainer.withTemp(
      effects,
      { imageId: bchnImageId },
      mainMounts,
      'delete-peers',
      async (sub) => {
        await sub.execFail(['rm', '-f', `${rootDir}${peerList}`])
      },
    )
    return {
      version: '1' as const,
      title: 'Peer List Deleted',
      message: `The node will rediscover peers for ${network} on the next startup.`,
      result: null,
    }
  },
)
