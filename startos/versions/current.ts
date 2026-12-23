import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import { bitcoinConfFile } from '../fileModels/bitcoin.conf'

export const current = VersionInfo.of({
  version: '29.0.0:19',
  releaseNotes: {
    en_US: `- Fix: after a crash, BCHN continues a Reindex Blockchain or Reindex Chainstate from its last save, and no longer repeats a finished one. Only the first step of Reindex Blockchain, reading the block files, starts over, and stopping the service during that step no longer makes BCHN download blocks it already has.
- Fix: a Minimum Relay Fee of 0, below 0.000001 or with more than 8 decimals no longer stops BCHN from starting. For 0, the default fee is used.
- Fix: a Block Notify Script with =, ; or # in it now runs as you typed it. If yours contains a semicolon or a backslash, enter it again.
- Fix: an entry under Add Peers or a file name under Wallet Files no longer stops BCHN from starting on a test network. IPv6 peers under Add Peers now work too.
- Reindex Chainstate is now disabled while a Prune Target is set, because a pruned node cannot finish it.`,
    es_ES: `- Corrección: tras un fallo, BCHN continúa un Reindex Blockchain o Reindex Chainstate desde lo último que guardó y ya no repite uno terminado. Solo vuelve a empezar el primer paso de Reindex Blockchain, la lectura de los archivos de bloques, y detener el servicio durante ese paso ya no hace que BCHN descargue bloques que ya tiene.
- Corrección: un Minimum Relay Fee de 0, inferior a 0.000001 o con más de 8 decimales ya no impide que BCHN se inicie. Con 0 se usa la comisión predeterminada.
- Corrección: un Block Notify Script que contiene =, ; o # ahora se ejecuta tal como lo escribió. Si el suyo contiene un punto y coma o una barra invertida, vuelva a introducirlo.
- Corrección: una entrada en Add Peers o un nombre de archivo en Wallet Files ya no impide que BCHN se inicie en una red de pruebas. Los pares IPv6 en Add Peers ahora también funcionan.
- Reindex Chainstate está ahora desactivado mientras haya un Prune Target definido, porque un nodo podado no puede terminarlo.`,
    de_DE: `- Korrektur: Nach einem Absturz setzt BCHN ein Reindex Blockchain oder Reindex Chainstate beim zuletzt gespeicherten Stand fort und wiederholt ein fertiges nicht mehr. Nur der erste Schritt von Reindex Blockchain, das Lesen der Blockdateien, beginnt von vorn. Wird der Dienst dabei gestoppt, lädt BCHN keine Blöcke mehr herunter, die es schon hat.
- Korrektur: Eine Minimum Relay Fee von 0, unter 0.000001 oder mit mehr als 8 Nachkommastellen verhindert den Start von BCHN nicht mehr. Bei 0 gilt die Standardgebühr.
- Korrektur: Ein Block Notify Script mit =, ; oder # wird jetzt so ausgeführt, wie Sie es eingegeben haben. Wenn Ihres ein Semikolon oder einen Backslash enthält, geben Sie es neu ein.
- Korrektur: Ein Eintrag unter Add Peers oder ein Dateiname unter Wallet Files verhindert den Start von BCHN in einem Testnetz nicht mehr. IPv6-Peers unter Add Peers funktionieren jetzt auch.
- Reindex Chainstate ist jetzt deaktiviert, solange ein Prune Target gesetzt ist, weil ein Node ohne alle Blöcke es nicht abschließen kann.`,
    pl_PL: `- Poprawka: po awarii BCHN kontynuuje Reindex Blockchain lub Reindex Chainstate od ostatniego zapisanego stanu i nie powtarza już ukończonego. Od nowa zaczyna się tylko pierwszy krok Reindex Blockchain, odczyt plików bloków, a zatrzymanie usługi w jego trakcie nie powoduje już, że BCHN pobiera bloki, które już ma.
- Poprawka: Minimum Relay Fee równe 0, niższe niż 0.000001 lub mające więcej niż 8 miejsc po przecinku nie uniemożliwia już uruchomienia BCHN. Przy 0 używana jest opłata domyślna.
- Poprawka: Block Notify Script zawierający =, ; lub # działa teraz tak, jak go wpisano. Jeśli zawiera średnik lub ukośnik wsteczny, wpisz go ponownie.
- Poprawka: wpis w Add Peers lub nazwa pliku w Wallet Files nie uniemożliwia już uruchomienia BCHN w sieci testowej. Węzły IPv6 w Add Peers też już działają.
- Reindex Chainstate jest teraz wyłączone, gdy ustawiono Prune Target, ponieważ węzeł bez wszystkich bloków nie może go ukończyć.`,
    fr_FR: `- Correction : après un plantage, BCHN reprend un Reindex Blockchain ou un Reindex Chainstate au dernier état enregistré et n’en répète plus un qui est terminé. Seule la première étape de Reindex Blockchain, la lecture des fichiers de blocs, recommence depuis le début, et arrêter le service pendant cette étape ne fait plus télécharger à BCHN des blocs qu’il a déjà.
- Correction : un Minimum Relay Fee de 0, inférieur à 0.000001 ou avec plus de 8 décimales n’empêche plus BCHN de démarrer. Avec 0, les frais par défaut sont utilisés.
- Correction : un Block Notify Script contenant =, ; ou # s’exécute désormais tel que vous l’avez saisi. Si le vôtre contient un point-virgule ou une barre oblique inverse, saisissez-le à nouveau.
- Correction : une entrée dans Add Peers ou un nom de fichier dans Wallet Files n’empêche plus BCHN de démarrer sur un réseau de test. Les pairs IPv6 dans Add Peers fonctionnent désormais aussi.
- Reindex Chainstate est désormais désactivé tant qu’un Prune Target est défini, car un nœud élagué ne peut pas le terminer.`,
  },
  migrations: {
    // Older versions could save a relay fee that BCHN refuses to start with: 0,
    // one with an exponent, or one with more than 8 decimals. Any other file
    // stays as it is, because a rewrite can change lines added by hand.
    up: async ({ effects }) => {
      await bitcoinConfFile.update(effects, (conf) => {
        const fee = conf?.raw?.minrelaytxfee
        if (!conf || fee === undefined) return null
        return fee < 0.000001 || fee !== conf.minrelaytxfee ? conf : null
      })
    },
    down: IMPOSSIBLE,
  },
})
