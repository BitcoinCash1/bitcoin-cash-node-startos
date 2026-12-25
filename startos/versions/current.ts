import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import { repairLegacyRelayFee } from '../fileModels/bitcoin.conf'
import { newReindexRequest, storeJson } from '../fileModels/store.json'

export const current = VersionInfo.of({
  version: '29.0.0:19',
  releaseNotes: {
    en_US: `- Fix: a finished reindex no longer repeats on restart. Reindex Blockchain retries until BCHN imports the existing block files, connects the imported chain, and saves the block index.
- Fix: a Minimum Relay Fee of 0, below 0.000001 or with more than 8 decimals no longer stops BCHN from starting. For 0, the default fee is used.
- Fix: a Block Notify Script with =, ; or # in it now runs as you typed it. If yours contains a semicolon or a backslash, enter it again.
- Fix: an entry under Add Peers or a file name under Wallet Files no longer stops BCHN from starting on a test network. IPv6 peers under Add Peers now work too.
- Reindex Chainstate is now disabled while a Prune Target is set, because a pruned node cannot finish it.
- Fix: BCHN now announces an onion address that you add to its Peer Interface, so other nodes can find yours and connect through Tor. Until now it did that only if you also wrote the address into bitcoin.conf. BCHN restarts by itself when you add or remove one.
- The Tor health check now reports inbound connections once the Peer Interface has an onion address.`,
    es_ES: `- Corrección: al reiniciar, no se repite una reindexación terminada. Reindex Blockchain se reintenta hasta que BCHN importa los archivos de bloques existentes, conecta la cadena importada y guarda el índice de bloques.
- Corrección: un Minimum Relay Fee de 0, inferior a 0.000001 o con más de 8 decimales ya no impide que BCHN se inicie. Con 0 se usa la comisión predeterminada.
- Corrección: un Block Notify Script que contiene =, ; o # ahora se ejecuta tal como lo escribió. Si el suyo contiene un punto y coma o una barra invertida, vuelva a introducirlo.
- Corrección: una entrada en Add Peers o un nombre de archivo en Wallet Files ya no impide que BCHN se inicie en una red de pruebas. Los pares IPv6 en Add Peers ahora también funcionan.
- Reindex Chainstate está ahora desactivado mientras haya un Prune Target definido, porque un nodo podado no puede terminarlo.
- Corrección: BCHN ahora anuncia la dirección onion que usted añada a su Interfaz de pares, para que otros nodos puedan encontrar el suyo y conectarse a través de Tor. Hasta ahora solo lo hacía si además escribía la dirección en bitcoin.conf. BCHN se reinicia solo cuando añade o quita una.
- La comprobación de estado de Tor indica ahora conexiones entrantes en cuanto la Interfaz de pares tiene una dirección onion.`,
    de_DE: `- Korrektur: Eine abgeschlossene Neuindizierung wird beim Neustart nicht wiederholt. Reindex Blockchain wird erneut versucht, bis BCHN die vorhandenen Blockdateien importiert, die importierte Kette verbunden und den Blockindex gespeichert hat.
- Korrektur: Eine Minimum Relay Fee von 0, unter 0.000001 oder mit mehr als 8 Nachkommastellen verhindert den Start von BCHN nicht mehr. Bei 0 gilt die Standardgebühr.
- Korrektur: Ein Block Notify Script mit =, ; oder # wird jetzt so ausgeführt, wie Sie es eingegeben haben. Wenn Ihres ein Semikolon oder einen Backslash enthält, geben Sie es neu ein.
- Korrektur: Ein Eintrag unter Add Peers oder ein Dateiname unter Wallet Files verhindert den Start von BCHN in einem Testnetz nicht mehr. IPv6-Peers unter Add Peers funktionieren jetzt auch.
- Reindex Chainstate ist jetzt deaktiviert, solange ein Prune Target gesetzt ist, weil ein Node ohne alle Blöcke es nicht abschließen kann.
- Korrektur: BCHN gibt eine Onion-Adresse, die Sie seiner Peer-Schnittstelle hinzufügen, jetzt an andere Knoten weiter, damit diese Ihren Knoten finden und sich über Tor verbinden können. Bisher geschah das nur, wenn Sie die Adresse auch in bitcoin.conf eingetragen hatten. BCHN startet von selbst neu, wenn Sie eine hinzufügen oder entfernen.
- Die Tor-Prüfung meldet jetzt eingehende Verbindungen, sobald die Peer-Schnittstelle eine Onion-Adresse hat.`,
    pl_PL: `- Poprawka: ukończone indeksowanie nie powtarza się po restarcie. Reindex Blockchain jest ponawiane do czasu, aż BCHN zaimportuje istniejące pliki bloków, połączy zaimportowany łańcuch i zapisze indeks bloków.
- Poprawka: Minimum Relay Fee równe 0, niższe niż 0.000001 lub mające więcej niż 8 miejsc po przecinku nie uniemożliwia już uruchomienia BCHN. Przy 0 używana jest opłata domyślna.
- Poprawka: Block Notify Script zawierający =, ; lub # działa teraz tak, jak go wpisano. Jeśli zawiera średnik lub ukośnik wsteczny, wpisz go ponownie.
- Poprawka: wpis w Add Peers lub nazwa pliku w Wallet Files nie uniemożliwia już uruchomienia BCHN w sieci testowej. Węzły IPv6 w Add Peers też już działają.
- Reindex Chainstate jest teraz wyłączone, gdy ustawiono Prune Target, ponieważ węzeł bez wszystkich bloków nie może go ukończyć.
- Poprawka: BCHN ogłasza teraz innym węzłom adres onion dodany do Interfejsu węzłów, dzięki czemu mogą one znaleźć ten węzeł i połączyć się z nim przez Tor. Dotychczas działo się tak tylko wtedy, gdy adres wpisano także do bitcoin.conf. BCHN uruchamia się ponownie samo po dodaniu lub usunięciu takiego adresu.
- Kontrola stanu Tor zgłasza teraz połączenia przychodzące, gdy tylko Interfejs węzłów ma adres onion.`,
    fr_FR: `- Correction : une réindexation terminée ne se répète plus au redémarrage. Reindex Blockchain est relancé jusqu’à ce que BCHN importe les fichiers de blocs existants, connecte la chaîne importée et enregistre l’index des blocs.
- Correction : un Minimum Relay Fee de 0, inférieur à 0.000001 ou avec plus de 8 décimales n’empêche plus BCHN de démarrer. Avec 0, les frais par défaut sont utilisés.
- Correction : un Block Notify Script contenant =, ; ou # s’exécute désormais tel que vous l’avez saisi. Si le vôtre contient un point-virgule ou une barre oblique inverse, saisissez-le à nouveau.
- Correction : une entrée dans Add Peers ou un nom de fichier dans Wallet Files n’empêche plus BCHN de démarrer sur un réseau de test. Les pairs IPv6 dans Add Peers fonctionnent désormais aussi.
- Reindex Chainstate est désormais désactivé tant qu’un Prune Target est défini, car un nœud élagué ne peut pas le terminer.
- Correction : BCHN annonce désormais l’adresse onion que vous ajoutez à son Interface des pairs, afin que d’autres nœuds puissent trouver le vôtre et s’y connecter par Tor. Jusqu’ici, il ne le faisait que si vous inscriviez aussi l’adresse dans bitcoin.conf. BCHN redémarre de lui-même lorsque vous en ajoutez ou en retirez une.
- Le contrôle Tor indique désormais des connexions entrantes dès que l’Interface des pairs a une adresse onion.`,
  },
  migrations: {
    up: async ({ effects }) => {
      await repairLegacyRelayFee(effects)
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
    down: IMPOSSIBLE,
  },
})
