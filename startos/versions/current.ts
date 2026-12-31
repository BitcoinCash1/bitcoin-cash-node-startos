import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import {
  bitcoinConfFile,
  clearRemovedOptions,
  repairLegacyRelayFee,
} from '../fileModels/bitcoin.conf'
import { newReindexRequest, storeJson } from '../fileModels/store.json'

/**
 * Whether users may downgrade from this release to an earlier one. Set it per
 * release: `true` only when earlier versions can still read the data this one
 * leaves behind, `false` when this release is one-way.
 */
const ALLOW_DOWNGRADE = false

export const current = VersionInfo.of({
  version: '29.2.0:10',
  releaseNotes: {
    en_US: `- Fix: when an update takes options that BCHN no longer accepts out of bitcoin.conf and the files it includes, or repairs the relay fee, this step no longer replaces characters that are not saved as UTF-8, such as an accented letter in the file name of a blocknotify command. Before, they were replaced in the whole file. If an earlier update did this to a file of yours, correct those characters by hand.`,
    es_ES: `- Corrección: cuando una actualización quita de bitcoin.conf y de los archivos que este incluye las opciones que BCHN ya no admite, o repara la comisión de retransmisión, este paso ya no sustituye los caracteres que no están guardados en UTF-8, como una letra con acento en el nombre de archivo de un comando blocknotify. Antes se sustituían en todo el archivo. Si una actualización anterior hizo esto en un archivo suyo, corrija esos caracteres a mano.`,
    de_DE: `- Korrektur: Wenn ein Update Optionen, die BCHN nicht mehr annimmt, aus bitcoin.conf und den dort eingebundenen Dateien entfernt oder die Relay-Gebühr repariert, ersetzt dieser Schritt keine Zeichen mehr, die nicht als UTF-8 gespeichert sind, etwa einen Umlaut im Dateinamen eines blocknotify-Befehls. Bisher wurden sie in der ganzen Datei ersetzt. Falls ein früheres Update das bei einer Ihrer Dateien getan hat, korrigieren Sie diese Zeichen von Hand.`,
    pl_PL: `- Poprawka: gdy aktualizacja usuwa z bitcoin.conf i dołączonych do niego plików opcje, których BCHN już nie przyjmuje, albo naprawia opłatę przekazywania, ten krok nie zastępuje już znaków niezapisanych w UTF-8, na przykład litery ze znakiem diakrytycznym w nazwie pliku polecenia blocknotify. Wcześniej były one zastępowane w całym pliku. Jeśli wcześniejsza aktualizacja zrobiła to w Twoim pliku, popraw te znaki ręcznie.`,
    fr_FR: `- Correction : lorsqu’une mise à jour retire de bitcoin.conf et des fichiers qu’il inclut les options que BCHN n’accepte plus, ou répare les frais de relais, cette étape ne remplace plus les caractères qui ne sont pas enregistrés en UTF-8, comme une lettre accentuée dans le nom de fichier d’une commande blocknotify. Auparavant, ils étaient remplacés dans tout le fichier. Si une mise à jour précédente a fait cela dans un de vos fichiers, corrigez ces caractères à la main.`,
  },
  migrations: {
    up: async ({ effects }) => {
      // BCHN refuses to start with a relay fee of 0, with an exponent or with
      // more than 8 decimals. Only that line changes.
      await repairLegacyRelayFee()
      await clearRemovedOptions(effects)
      // It also refuses a prune target from 2 to 549. Any other file stays as it
      // is, because a rewrite can change lines added by hand.
      await bitcoinConfFile.update(effects, (conf) => {
        const prune = conf?.raw?.prune ?? 0
        return conf && prune > 1 && prune < 550 ? conf : null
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
