import { T } from '@start9labs/start-sdk'
import { bchnImageId } from '../manifest'
import { sdk } from '../sdk'
import { storeJson } from '../fileModels/store.json'
import {
  networkPorts,
  Network,
  GetBlockchainInfo,
  GetNetworkInfo,
  mainMounts,
} from '../utils'
import { i18n } from '../i18n'

export const runtimeInfo = sdk.Action.withoutInput(
  'runtime-info',
  async ({ effects: _effects }) => ({
    name: i18n('Node Info'),
    description: i18n(
      'Display current node runtime information: version, network, connections, sync status.',
    ),
    warning: null,
    allowedStatuses: 'only-running' as const,
    group: null,
    visibility: 'enabled' as const,
  }),
  async ({ effects }) => {
    const store = await storeJson.read().once()
    const network: Network = store?.network ?? 'mainnet'
    const rpcUser = store?.rpcUser ?? 'bitcoincashd'
    const rpcPassword = store?.rpcPassword ?? ''
    const { rpc: rpcPort } = networkPorts[network]

    return sdk.SubContainer.withTemp(
      effects,
      { imageId: bchnImageId },
      mainMounts,
      'runtime-info',
      async (sub) => {
        const cliBase = [
          'bitcoin-cli',
          `-rpcconnect=127.0.0.1`,
          `-rpcport=${rpcPort}`,
          `-rpcuser=${rpcUser}`,
          `-rpcpassword=${rpcPassword}`,
        ]

        const [netRes, chainRes] = await Promise.all([
          sub.exec([...cliBase, 'getnetworkinfo']).catch(() => null),
          sub.exec([...cliBase, 'getblockchaininfo']).catch(() => null),
        ])

        const net: GetNetworkInfo | null =
          netRes?.exitCode === 0 ? JSON.parse(netRes.stdout.toString()) : null
        const chain: GetBlockchainInfo | null =
          chainRes?.exitCode === 0
            ? JSON.parse(chainRes.stdout.toString())
            : null

        const value: T.ActionResultMember[] = []
        if (net) {
          value.push(
            single(
              i18n('Version'),
              net.subversion,
              i18n('The BCHN release this node runs'),
            ),
            single(
              i18n('Network Active'),
              net.networkactive ? i18n('Yes') : i18n('No'),
              i18n('Whether peer-to-peer networking is turned on'),
            ),
            single(
              i18n('Connections'),
              i18n('${total} (${inbound} in / ${outbound} out)', {
                total: String(net.connections),
                inbound: String(net.connections_in),
                outbound: String(net.connections_out),
              }),
              i18n('The number of peers connected (inbound and outbound)'),
            ),
          )
        }
        if (chain) {
          value.push(
            single(
              i18n('Chain'),
              `${chain.pruned ? i18n('pruned') : i18n('archival')} ${network}`,
              i18n(
                'The network this node follows, and whether it keeps every block',
              ),
            ),
            single(
              i18n('Blocks'),
              `${chain.blocks} / ${chain.headers}`,
              i18n('Blocks verified out of block headers received'),
            ),
            single(
              i18n('Sync'),
              chain.initialblockdownload
                ? `${(chain.verificationprogress * 100).toFixed(2)}%`
                : i18n('Complete'),
              i18n('How much of the blockchain this node has verified'),
            ),
          )
        }

        return {
          version: '1' as const,
          title: i18n('Node Runtime Info'),
          message: value.length
            ? null
            : i18n(
                'The node did not answer RPC requests. It may still be starting.',
              ),
          result: value.length ? { type: 'group' as const, value } : null,
        }
      },
    )
  },
)

function single(
  name: string,
  value: string,
  description: string,
): T.ActionResultMember {
  return {
    type: 'single',
    name,
    description,
    value,
    copyable: false,
    masked: false,
    launchable: false,
    qr: false,
  }
}
