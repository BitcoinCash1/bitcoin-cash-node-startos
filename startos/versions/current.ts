import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import {
  bitcoinConfFile,
  repairLegacyRelayFee,
} from '../fileModels/bitcoin.conf'
import { newReindexRequest, storeJson } from '../fileModels/store.json'

/**
 * Whether users may downgrade from this release to an earlier one. Set it per
 * release: `true` only when earlier versions can still read the data this one
 * leaves behind, `false` when this release is one-way.
 */
const ALLOW_DOWNGRADE = false

/** BCHN 23.1.0 removed both limits, and 29.2.0 the block size. */
const REMOVED_OPTIONS = [
  'limitancestorcount',
  'limitdescendantcount',
  'excessiveblocksize',
]

export const current = VersionInfo.of({
  version: '29.2.0:7',
  releaseNotes: {
    en_US: `- Fix: BCHN now announces an onion address that you add to its Peer Interface, so other nodes can find yours and connect through Tor. Until now it did that only if you also wrote the address into bitcoin.conf. BCHN restarts by itself when you add or remove one.
- The Tor health check now reports inbound connections once the Peer Interface has an onion address.`,
    es_ES: `- Corrección: BCHN ahora anuncia la dirección onion que usted añada a su Interfaz de pares, para que otros nodos puedan encontrar el suyo y conectarse a través de Tor. Hasta ahora solo lo hacía si además escribía la dirección en bitcoin.conf. BCHN se reinicia solo cuando añade o quita una.
- La comprobación de estado de Tor indica ahora conexiones entrantes en cuanto la Interfaz de pares tiene una dirección onion.`,
    de_DE: `- Korrektur: BCHN gibt eine Onion-Adresse, die Sie seiner Peer-Schnittstelle hinzufügen, jetzt an andere Knoten weiter, damit diese Ihren Knoten finden und sich über Tor verbinden können. Bisher geschah das nur, wenn Sie die Adresse auch in bitcoin.conf eingetragen hatten. BCHN startet von selbst neu, wenn Sie eine hinzufügen oder entfernen.
- Die Tor-Prüfung meldet jetzt eingehende Verbindungen, sobald die Peer-Schnittstelle eine Onion-Adresse hat.`,
    pl_PL: `- Poprawka: BCHN ogłasza teraz innym węzłom adres onion dodany do Interfejsu węzłów, dzięki czemu mogą one znaleźć ten węzeł i połączyć się z nim przez Tor. Dotychczas działo się tak tylko wtedy, gdy adres wpisano także do bitcoin.conf. BCHN uruchamia się ponownie samo po dodaniu lub usunięciu takiego adresu.
- Kontrola stanu Tor zgłasza teraz połączenia przychodzące, gdy tylko Interfejs węzłów ma adres onion.`,
    fr_FR: `- Correction : BCHN annonce désormais l’adresse onion que vous ajoutez à son Interface des pairs, afin que d’autres nœuds puissent trouver le vôtre et s’y connecter par Tor. Jusqu’ici, il ne le faisait que si vous inscriviez aussi l’adresse dans bitcoin.conf. BCHN redémarre de lui-même lorsque vous en ajoutez ou en retirez une.
- Le contrôle Tor indique désormais des connexions entrantes dès que l’Interface des pairs a une adresse onion.`,
  },
  migrations: {
    up: async ({ effects }) => {
      // BCHN refuses to start with a relay fee of 0, with an exponent or with
      // more than 8 decimals. Only that line changes.
      await repairLegacyRelayFee(effects)
      // It also refuses an option it has removed and a prune target from 2 to
      // 549. Any other file stays as it is, because a rewrite can change lines
      // added by hand.
      await bitcoinConfFile.update(effects, (conf) => {
        if (!conf?.raw) return null
        const { prune = 0, ...others } = conf.raw
        const refused =
          REMOVED_OPTIONS.some((option) => option in others) ||
          (prune > 1 && prune < 550)
        return refused ? conf : null
      })
      await storeJson.update(effects, (store) => {
        if (!store) return null
        const { reindexBlockchain, reindexChainstate, ...next } = store
        if (reindexBlockchain === undefined && reindexChainstate === undefined)
          return null
        const kind =
          reindexBlockchain === true
            ? 'blockchain'
            : reindexChainstate === true
              ? 'chainstate'
              : null
        return {
          ...next,
          reindex: next.reindex ?? (kind ? newReindexRequest(kind) : null),
        }
      })
    },
    down: ALLOW_DOWNGRADE ? async () => {} : IMPOSSIBLE,
  },
})
