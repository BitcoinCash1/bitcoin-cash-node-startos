import { sdk } from './sdk'
import { bitcoinConfFile } from './fileModels/bitcoin.conf'
import { isOnionAddress, peerOnions } from './utils'

const tor = sdk.Dependency.optional('tor', {
  description:
    'Provides the Tor proxy for onion peers and publishes onion addresses added to the Peer interface.',
  metadata: {
    title: 'Tor',
    icon: 'https://raw.githubusercontent.com/Start9Labs/tor-startos/65faea17febc739d910e8c26ff4e61f6333487a8/icon.svg',
  },
  kind: 'running',
  versionRange: '>=0.4.9.11:4',
  healthChecks: [],
  enabled: async ({ effects }) => {
    const { externalip, onlynet } =
      (await bitcoinConfFile
        .read((c) => ({ externalip: c.raw?.externalip, onlynet: c.onlynet }))
        .const(effects)) ?? {}
    const onions = await peerOnions(effects).const()
    return !!(
      onions.length ||
      externalip?.some(isOnionAddress) ||
      onlynet?.includes('onion')
    )
  },
})

export const dependencies = sdk.Dependencies.of().addDependency(tor)
