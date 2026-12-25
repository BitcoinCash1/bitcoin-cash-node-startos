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
  version: '29.2.0:6',
  releaseNotes: {
    en_US: `- Fix: Reindex Blockchain now counts as finished only when BCHN itself reports that it has read and connected every block it has stored. A stop or crash before that starts it over.
- Fix: a Reindex Blockchain or Reindex Chainstate that you start just as an earlier one finishes is no longer lost.
- Fix: Block Notify Script, Add Peers and Wallet Files no longer override what you set in bitcoin.conf yourself with an included file (includeconf) or by turning an option off, as in nowallet=1.
- An update from an older version now changes only the Minimum Relay Fee line when BCHN refuses that value, and leaves the rest of bitcoin.conf as it is.`,
    es_ES: `- Corrección: Reindexar la cadena de bloques solo se da por terminado cuando el propio BCHN informa de que ha leído y conectado todos los bloques que tiene guardados. Si se detiene o falla antes, vuelve a empezar.
- Corrección: ya no se pierde un Reindexar la cadena de bloques o un Reindexar el chainstate iniciado justo cuando termina uno anterior.
- Corrección: Script de notificación de bloques, Añadir pares y Archivos de cartera ya no anulan lo que usted mismo definió en bitcoin.conf con un archivo incluido (includeconf) o desactivando una opción, como en nowallet=1.
- Al actualizar desde una versión anterior, ahora solo se cambia la línea de Comisión mínima de retransmisión si BCHN rechaza ese valor, y el resto de bitcoin.conf queda como está.`,
    de_DE: `- Korrektur: Blockchain neu indizieren gilt erst dann als fertig, wenn BCHN selbst meldet, dass es alle gespeicherten Blöcke gelesen und verbunden hat. Nach einem Stopp oder Absturz davor beginnt es von vorn.
- Korrektur: Ein Blockchain neu indizieren oder Chainstate neu indizieren, das Sie genau dann starten, wenn ein früheres fertig wird, geht nicht mehr verloren.
- Korrektur: Block-Benachrichtigungsskript, Peers hinzufügen und Wallet-Dateien setzen sich nicht mehr über das hinweg, was Sie in bitcoin.conf selbst mit einer eingebundenen Datei (includeconf) oder durch Ausschalten einer Option wie nowallet=1 festgelegt haben.
- Beim Update von einer älteren Version wird jetzt nur die Zeile der Mindest-Relaygebühr geändert, falls BCHN den Wert ablehnt. Der Rest von bitcoin.conf bleibt, wie er ist.`,
    pl_PL: `- Poprawka: Ponownie zindeksuj blockchain jest uznawane za ukończone dopiero wtedy, gdy samo BCHN zgłosi, że odczytało i połączyło wszystkie zapisane bloki. Po wcześniejszym zatrzymaniu lub awarii zaczyna się od nowa.
- Poprawka: Ponownie zindeksuj blockchain lub Ponownie zindeksuj chainstate uruchomione dokładnie wtedy, gdy kończy się poprzednie, nie jest już tracone.
- Poprawka: Skrypt powiadomień o blokach, Dodaj węzły i Pliki portfela nie zastępują już tego, co ustawiono samodzielnie w bitcoin.conf za pomocą dołączonego pliku (includeconf) lub przez wyłączenie opcji, np. nowallet=1.
- Aktualizacja ze starszej wersji zmienia teraz tylko wiersz Minimalna opłata przekazywania, gdy BCHN odrzuca tę wartość, a reszta pliku bitcoin.conf pozostaje bez zmian.`,
    fr_FR: `- Correction : Réindexer la chaîne de blocs n’est considéré comme terminé que lorsque BCHN indique lui-même avoir lu et connecté tous les blocs qu’il a enregistrés. Après un arrêt ou un plantage avant ce point, l’opération recommence.
- Correction : un Réindexer la chaîne de blocs ou un Réindexer le chainstate lancé au moment où le précédent se termine n’est plus perdu.
- Correction : Script de notification de bloc, Ajouter des pairs et Fichiers de portefeuille ne remplacent plus ce que vous avez défini vous-même dans bitcoin.conf avec un fichier inclus (includeconf) ou en désactivant une option, comme nowallet=1.
- Une mise à jour depuis une version antérieure ne modifie plus que la ligne Frais de relais minimaux lorsque BCHN refuse cette valeur, et laisse le reste de bitcoin.conf tel quel.`,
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
