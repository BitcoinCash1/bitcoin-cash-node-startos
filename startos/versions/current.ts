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
  version: '29.2.0:9',
  releaseNotes: {
    en_US: `- Fix: BCHN starts again after an update when a network section of bitcoin.conf, or a file it includes, still sets excessiveblocksize, limitancestorcount or limitdescendantcount. BCHN no longer knows these options and refuses to start with them. The package now removes those lines there too, for included files in the data volume.
- Fix: the same clean-up runs when you install BCHN again after an uninstall that kept your data.`,
    es_ES: `- Corrección: BCHN vuelve a arrancar tras una actualización cuando una sección de red de bitcoin.conf, o un archivo que este incluye, todavía define excessiveblocksize, limitancestorcount o limitdescendantcount. BCHN ya no conoce estas opciones y se niega a arrancar con ellas. El paquete elimina ahora esas líneas también ahí, en el caso de los archivos incluidos cuando están en el volumen de datos.
- Corrección: la misma limpieza se hace al instalar BCHN de nuevo después de una desinstalación que conservó sus datos.`,
    de_DE: `- Korrektur: BCHN startet nach einem Update wieder, wenn ein Netzwerkabschnitt von bitcoin.conf oder eine dort eingebundene Datei noch excessiveblocksize, limitancestorcount oder limitdescendantcount setzt. BCHN kennt diese Optionen nicht mehr und startet mit ihnen nicht. Das Paket entfernt diese Zeilen jetzt auch dort, bei eingebundenen Dateien im Datenvolume.
- Korrektur: Dieselbe Bereinigung läuft, wenn Sie BCHN nach einer Deinstallation, bei der Ihre Daten erhalten blieben, erneut installieren.`,
    pl_PL: `- Poprawka: BCHN znów uruchamia się po aktualizacji, gdy sekcja sieci w bitcoin.conf albo dołączony do niego plik nadal ustawia excessiveblocksize, limitancestorcount lub limitdescendantcount. BCHN nie zna już tych opcji i nie uruchamia się z nimi. Pakiet usuwa teraz te wiersze także tam, a w dołączonych plikach wtedy, gdy leżą w woluminie danych.
- Poprawka: to samo czyszczenie działa przy ponownej instalacji BCHN po odinstalowaniu, które zachowało dane.`,
    fr_FR: `- Correction : BCHN démarre de nouveau après une mise à jour lorsqu’une section de réseau de bitcoin.conf, ou un fichier qu’il inclut, définit encore excessiveblocksize, limitancestorcount ou limitdescendantcount. BCHN ne connaît plus ces options et refuse de démarrer avec elles. Le paquet supprime désormais ces lignes là aussi, pour les fichiers inclus qui se trouvent dans le volume de données.
- Correction : le même nettoyage a lieu lorsque vous réinstallez BCHN après une désinstallation qui a conservé vos données.`,
  },
  migrations: {
    up: async ({ effects }) => {
      // BCHN refuses to start with a relay fee of 0, with an exponent or with
      // more than 8 decimals. Only that line changes.
      await repairLegacyRelayFee(effects)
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
