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
    en_US: `- Fix: when an update cleans up bitcoin.conf and the files it includes, it now changes only the lines it removes or repairs. Before, characters that are not saved as UTF-8, such as an accented letter in the file name of a blocknotify command, were replaced in the whole file. If 29.2.0:9 did this to a file of yours, correct those characters by hand.`,
    es_ES: `- Corrección: cuando una actualización limpia bitcoin.conf y los archivos que este incluye, ahora solo cambia las líneas que elimina o repara. Antes, los caracteres que no están guardados en UTF-8, como una letra con acento en el nombre de archivo de un comando blocknotify, se sustituían en todo el archivo. Si 29.2.0:9 hizo esto en un archivo suyo, corrija esos caracteres a mano.`,
    de_DE: `- Korrektur: Wenn ein Update bitcoin.conf und die dort eingebundenen Dateien bereinigt, ändert es jetzt nur noch die Zeilen, die es entfernt oder repariert. Bisher wurden Zeichen, die nicht als UTF-8 gespeichert sind, etwa ein Umlaut im Dateinamen eines blocknotify-Befehls, in der ganzen Datei ersetzt. Falls 29.2.0:9 das bei einer Ihrer Dateien getan hat, korrigieren Sie diese Zeichen von Hand.`,
    pl_PL: `- Poprawka: gdy aktualizacja czyści bitcoin.conf i dołączone do niego pliki, zmienia teraz tylko te wiersze, które usuwa lub naprawia. Wcześniej znaki niezapisane w UTF-8, na przykład litera ze znakiem diakrytycznym w nazwie pliku polecenia blocknotify, były zastępowane w całym pliku. Jeśli wersja 29.2.0:9 zrobiła to w Twoim pliku, popraw te znaki ręcznie.`,
    fr_FR: `- Correction : lorsqu’une mise à jour nettoie bitcoin.conf et les fichiers qu’il inclut, elle ne modifie plus que les lignes qu’elle supprime ou répare. Auparavant, les caractères qui ne sont pas enregistrés en UTF-8, comme une lettre accentuée dans le nom de fichier d’une commande blocknotify, étaient remplacés dans tout le fichier. Si la version 29.2.0:9 a fait cela dans un de vos fichiers, corrigez ces caractères à la main.`,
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
