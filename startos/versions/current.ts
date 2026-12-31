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
  version: '29.2.0:11',
  releaseNotes: {
    en_US: `- Fix: an update that changes bitcoin.conf or a file it includes no longer deletes a file of yours named .bchn-conf-tmp in the same folder. Only 29.2.0:10 could do that.`,
    es_ES: `- Corrección: una actualización que cambia bitcoin.conf o un archivo que este incluye ya no borra un archivo suyo llamado .bchn-conf-tmp en la misma carpeta. Solo 29.2.0:10 podía hacerlo.`,
    de_DE: `- Korrektur: Ein Update, das bitcoin.conf oder eine dort eingebundene Datei ändert, löscht keine eigene Datei namens .bchn-conf-tmp mehr im selben Ordner. Nur 29.2.0:10 konnte das tun.`,
    pl_PL: `- Poprawka: aktualizacja, która zmienia bitcoin.conf lub dołączony do niego plik, nie usuwa już Twojego pliku o nazwie .bchn-conf-tmp w tym samym folderze. Mogła to zrobić tylko wersja 29.2.0:10.`,
    fr_FR: `- Correction : une mise à jour qui modifie bitcoin.conf ou un fichier qu’il inclut ne supprime plus un de vos fichiers nommé .bchn-conf-tmp dans le même dossier. Seule la version 29.2.0:10 pouvait le faire.`,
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
