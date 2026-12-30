import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import {
  bitcoinConfFile,
  removeExcessiveBlockSize,
  repairLegacyRelayFee,
} from '../fileModels/bitcoin.conf'
import { newReindexRequest, storeJson } from '../fileModels/store.json'

/**
 * Whether users may downgrade from this release to an earlier one. Set it per
 * release: `true` only when earlier versions can still read the data this one
 * leaves behind, `false` when this release is one-way.
 */
const ALLOW_DOWNGRADE = false

/** BCHN 23.1.0 removed both limits. */
const REMOVED_OPTIONS = ['limitancestorcount', 'limitdescendantcount']

export const current = VersionInfo.of({
  version: '29.2.0:8',
  releaseNotes: {
    en_US: `- Fix: BCHN keeps to your own announcement settings in bitcoin.conf. Before, it could announce the onion address of its Peer Interface although an included file, or a section with a comment behind its name, said noexternalip=1.
- Fix: with listen=0 or connect in bitcoin.conf, BCHN no longer restarts when you add or remove an onion address.
- The Tor health check now says whether BCHN announces the onion address of the Peer Interface, uses one from bitcoin.conf or announces none.`,
    es_ES: `- Corrección: BCHN respeta sus propios ajustes de anuncio en bitcoin.conf. Antes podía anunciar la dirección onion de su Interfaz de pares aunque un archivo incluido, o una sección con un comentario tras su nombre, indicara noexternalip=1.
- Corrección: con listen=0 o connect en bitcoin.conf, BCHN ya no se reinicia cuando usted añade o quita una dirección onion.
- La comprobación de estado de Tor indica ahora si BCHN anuncia la dirección onion de la Interfaz de pares, usa una de bitcoin.conf o no anuncia ninguna.`,
    de_DE: `- Korrektur: BCHN hält sich an Ihre eigenen Einstellungen zur Bekanntgabe in bitcoin.conf. Bisher konnte es die Onion-Adresse seiner Peer-Schnittstelle bekannt geben, obwohl eine eingebundene Datei oder ein Abschnitt mit einem Kommentar hinter dem Namen noexternalip=1 enthielt.
- Korrektur: Mit listen=0 oder connect in bitcoin.conf startet BCHN nicht mehr neu, wenn Sie eine Onion-Adresse hinzufügen oder entfernen.
- Die Tor-Prüfung sagt jetzt, ob BCHN die Onion-Adresse der Peer-Schnittstelle bekannt gibt, eine aus bitcoin.conf verwendet oder keine bekannt gibt.`,
    pl_PL: `- Poprawka: BCHN trzyma się własnych ustawień ogłaszania z bitcoin.conf. Wcześniej mógł ogłaszać adres onion swojego Interfejsu węzłów, mimo że dołączony plik albo sekcja z komentarzem za nazwą zawierały noexternalip=1.
- Poprawka: przy listen=0 lub connect w bitcoin.conf BCHN nie uruchamia się już ponownie po dodaniu lub usunięciu adresu onion.
- Kontrola stanu Tor podaje teraz, czy BCHN ogłasza adres onion Interfejsu węzłów, używa adresu z bitcoin.conf, czy nie ogłasza żadnego.`,
    fr_FR: `- Correction : BCHN respecte vos propres réglages d’annonce dans bitcoin.conf. Auparavant, il pouvait annoncer l’adresse onion de son Interface des pairs alors qu’un fichier inclus, ou une section avec un commentaire après son nom, indiquait noexternalip=1.
- Correction : avec listen=0 ou connect dans bitcoin.conf, BCHN ne redémarre plus lorsque vous ajoutez ou retirez une adresse onion.
- Le contrôle Tor indique désormais si BCHN annonce l’adresse onion de l’Interface des pairs, en utilise une de bitcoin.conf ou n’en annonce aucune.`,
  },
  migrations: {
    up: async ({ effects }) => {
      // BCHN refuses to start with a relay fee of 0, with an exponent or with
      // more than 8 decimals. Only that line changes.
      await repairLegacyRelayFee(effects)
      await removeExcessiveBlockSize(effects)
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
