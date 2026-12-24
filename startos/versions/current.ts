import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import { bitcoinConfFile } from '../fileModels/bitcoin.conf'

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
  version: '29.2.0:5',
  releaseNotes: {
    en_US: `- Fix: if BCHN stops or crashes while Reindex Blockchain reads the block files, it no longer downloads blocks it already has. This first step starts over instead.
- Fix: a Minimum Relay Fee with more than 8 decimals no longer stops BCHN from starting.
- Fix: a Block Notify Script with \\; in it is no longer cut off at that point. If yours was, enter it again.
- Fix: an entry under Add Peers or a file name under Wallet Files no longer stops BCHN from starting on a test network. IPv6 peers under Add Peers now work too.
- Fix: a section you added to bitcoin.conf yourself, such as [chip], no longer makes the service restart over and over.
- Reindex Chainstate is now disabled while a Prune Target is set, because a pruned node cannot finish it.`,
    es_ES: `- Corrección: si BCHN se detiene o falla mientras Reindexar la cadena de bloques lee los archivos de bloques, ya no descarga bloques que ya tiene. En su lugar, ese primer paso vuelve a empezar.
- Corrección: una Comisión mínima de retransmisión con más de 8 decimales ya no impide que BCHN se inicie.
- Corrección: un Script de notificación de bloques que contiene \\; ya no se corta en ese punto. Si el suyo se cortó, vuelva a introducirlo.
- Corrección: una entrada en Añadir pares o un nombre de archivo en Archivos de cartera ya no impide que BCHN se inicie en una red de pruebas. Los pares IPv6 en Añadir pares ahora también funcionan.
- Corrección: una sección que usted añadió a bitcoin.conf, como [chip], ya no hace que el servicio se reinicie una y otra vez.
- Reindexar el chainstate está ahora desactivado mientras haya un Objetivo de poda definido, porque un nodo podado no puede terminarlo.`,
    de_DE: `- Korrektur: Wenn BCHN beendet wird oder abstürzt, während Blockchain neu indizieren die Blockdateien liest, lädt es keine Blöcke mehr herunter, die es schon hat. Stattdessen beginnt dieser erste Schritt von vorn.
- Korrektur: Eine Mindest-Relaygebühr mit mehr als 8 Nachkommastellen verhindert den Start von BCHN nicht mehr.
- Korrektur: Ein Block-Benachrichtigungsskript mit \\; wird an dieser Stelle nicht mehr abgeschnitten. Wurde Ihres abgeschnitten, geben Sie es neu ein.
- Korrektur: Ein Eintrag unter Peers hinzufügen oder ein Dateiname unter Wallet-Dateien verhindert den Start von BCHN in einem Testnetz nicht mehr. IPv6-Peers unter Peers hinzufügen funktionieren jetzt auch.
- Korrektur: Ein Abschnitt, den Sie selbst in bitcoin.conf eingefügt haben, etwa [chip], lässt den Dienst nicht mehr immer wieder neu starten.
- Chainstate neu indizieren ist jetzt deaktiviert, solange ein Pruning-Ziel gesetzt ist, weil ein Node ohne alle Blöcke es nicht abschließen kann.`,
    pl_PL: `- Poprawka: gdy BCHN zatrzyma się lub ulegnie awarii, kiedy Ponownie zindeksuj blockchain odczytuje pliki bloków, nie pobiera już bloków, które ma. Zamiast tego ten pierwszy krok zaczyna się od nowa.
- Poprawka: Minimalna opłata przekazywania mająca więcej niż 8 miejsc po przecinku nie uniemożliwia już uruchomienia BCHN.
- Poprawka: Skrypt powiadomień o blokach zawierający \\; nie jest już ucinany w tym miejscu. Jeśli został ucięty, wpisz go ponownie.
- Poprawka: wpis w Dodaj węzły lub nazwa pliku w Pliki portfela nie uniemożliwia już uruchomienia BCHN w sieci testowej. Węzły IPv6 w Dodaj węzły też już działają.
- Poprawka: sekcja dodana samodzielnie do bitcoin.conf, np. [chip], nie powoduje już ciągłego ponownego uruchamiania usługi.
- Ponownie zindeksuj chainstate jest teraz wyłączone, gdy ustawiono Cel przycinania, ponieważ węzeł bez wszystkich bloków nie może go ukończyć.`,
    fr_FR: `- Correction : si BCHN s’arrête ou plante pendant que Réindexer la chaîne de blocs lit les fichiers de blocs, il ne télécharge plus des blocs qu’il a déjà. Cette première étape recommence alors depuis le début.
- Correction : des Frais de relais minimaux avec plus de 8 décimales n’empêchent plus BCHN de démarrer.
- Correction : un Script de notification de bloc contenant \\; n’est plus coupé à cet endroit. Si le vôtre l’a été, saisissez-le à nouveau.
- Correction : une entrée dans Ajouter des pairs ou un nom de fichier dans Fichiers de portefeuille n’empêche plus BCHN de démarrer sur un réseau de test. Les pairs IPv6 dans Ajouter des pairs fonctionnent désormais aussi.
- Correction : une section que vous avez ajoutée vous-même à bitcoin.conf, comme [chip], ne fait plus redémarrer le service en boucle.
- Réindexer le chainstate est désormais désactivé tant qu’une Cible d’élagage est définie, car un nœud élagué ne peut pas le terminer.`,
  },
  migrations: {
    // Repairs what BCHN refuses to start with: an option it has removed, a prune
    // target from 2 to 549, or a relay fee of 0, with an exponent or with more
    // than 8 decimals. Any other file stays as it is, because a rewrite can
    // change lines added by hand.
    up: async ({ effects }) => {
      await bitcoinConfFile.update(effects, (conf) => {
        if (!conf?.raw) return null
        const { prune = 0, minrelaytxfee: fee, ...others } = conf.raw
        const refused =
          REMOVED_OPTIONS.some((option) => option in others) ||
          (prune > 1 && prune < 550) ||
          (fee !== undefined && (fee < 0.000001 || fee !== conf.minrelaytxfee))
        return refused ? conf : null
      })
    },
    down: ALLOW_DOWNGRADE ? async () => {} : IMPOSSIBLE,
  },
})
