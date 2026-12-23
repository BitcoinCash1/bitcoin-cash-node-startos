import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import { bitcoinConfFile } from '../fileModels/bitcoin.conf'

/**
 * Whether users may downgrade from this release to an earlier one. Set it per
 * release: `true` only when earlier versions can still read the data this one
 * leaves behind, `false` when this release is one-way.
 */
const ALLOW_DOWNGRADE = false

export const current = VersionInfo.of({
  version: '29.2.0:4',
  releaseNotes: {
    en_US: `- Fix: after restoring a backup, services that depend on BCHN are no longer told it is synced before it has caught up.
- Blockchain data and debug logs that older versions left in an existing backup are removed at the next backup.
- Fix: the update no longer fails when an older version saved a Minimum Relay Fee of 0. The default fee is used instead.
- Fix: after Reindex Blockchain or Reindex Chainstate, a crash or a stop by BCHN itself no longer makes it start the whole rebuild again.
- Fix: a Minimum Relay Fee below 0.000001 no longer stops BCHN from starting.
- Fix: a Block Notify Script with =, ; or # in it now runs as you typed it.`,
    es_ES: `- Corrección: tras restaurar una copia de seguridad, los servicios que dependen de BCHN ya no lo ven como sincronizado antes de que se haya puesto al día.
- Los datos de la cadena de bloques y los registros de depuración que versiones anteriores dejaron en una copia existente se eliminan en la próxima copia.
- Corrección: la actualización ya no falla si una versión anterior guardó una Comisión mínima de retransmisión de 0. Se usa la comisión predeterminada.
- Corrección: tras Reindexar la cadena de bloques o Reindexar el chainstate, si BCHN falla o se detiene por sí mismo ya no vuelve a empezar toda la reconstrucción.
- Corrección: una Comisión mínima de retransmisión inferior a 0.000001 ya no impide que BCHN se inicie.
- Corrección: un Script de notificación de bloques que contiene =, ; o # ahora se ejecuta tal como lo escribió.`,
    de_DE: `- Korrektur: Nach dem Wiederherstellen eines Backups gilt BCHN für abhängige Dienste nicht mehr als synchronisiert, bevor es aufgeholt hat.
- Blockchain-Daten und Debug-Protokolle, die ältere Versionen in einem bestehenden Backup hinterlassen haben, werden beim nächsten Backup entfernt.
- Korrektur: Die Aktualisierung schlägt nicht mehr fehl, wenn eine ältere Version eine Mindest-Relaygebühr von 0 gespeichert hat. Stattdessen gilt die Standardgebühr.
- Korrektur: Wenn BCHN nach Blockchain neu indizieren oder Chainstate neu indizieren abstürzt oder sich selbst beendet, beginnt der gesamte Neuaufbau nicht mehr von vorn.
- Korrektur: Eine Mindest-Relaygebühr unter 0.000001 verhindert den Start von BCHN nicht mehr.
- Korrektur: Ein Block-Benachrichtigungsskript mit =, ; oder # wird jetzt so ausgeführt, wie Sie es eingegeben haben.`,
    pl_PL: `- Poprawka: po przywróceniu kopii zapasowej usługi zależne od BCHN nie widzą go już jako zsynchronizowanego, zanim nadrobi zaległości.
- Dane łańcucha bloków i dzienniki debugowania pozostawione w istniejącej kopii przez starsze wersje są usuwane przy następnej kopii.
- Poprawka: aktualizacja nie kończy się już błędem, gdy starsza wersja zapisała Minimalną opłatę przekazywania równą 0. Używana jest wtedy opłata domyślna.
- Poprawka: gdy po użyciu Ponownie zindeksuj blockchain lub Ponownie zindeksuj chainstate BCHN ulegnie awarii albo sam się zatrzyma, cała odbudowa nie zaczyna się już od nowa.
- Poprawka: Minimalna opłata przekazywania poniżej 0.000001 nie uniemożliwia już uruchomienia BCHN.
- Poprawka: Skrypt powiadomień o blokach zawierający =, ; lub # działa teraz tak, jak go wpisano.`,
    fr_FR: `- Correction : après la restauration d’une sauvegarde, les services qui dépendent de BCHN ne le voient plus comme synchronisé avant qu’il ait rattrapé son retard.
- Les données de la blockchain et les journaux de débogage laissés dans une sauvegarde existante par d’anciennes versions sont supprimés à la prochaine sauvegarde.
- Correction : la mise à jour n’échoue plus lorsqu’une ancienne version avait enregistré des Frais de relais minimaux de 0. Les frais par défaut sont alors utilisés.
- Correction : après Réindexer la chaîne de blocs ou Réindexer le chainstate, si BCHN plante ou s’arrête de lui-même, toute la reconstruction ne recommence plus depuis le début.
- Correction : des Frais de relais minimaux inférieurs à 0.000001 n’empêchent plus BCHN de démarrer.
- Correction : un Script de notification de bloc contenant =, ; ou # s’exécute désormais tel que vous l’avez saisi.`,
  },
  migrations: {
    // Repeats 29.0.0:13 for installs that skip it (29.2.0:0 and 29.0.0:14-17
    // sort above it): BCHN rejects the two limit keys, and 29.2.0 also
    // rejects excessiveblocksize. The write also raises a prune target BCHN
    // refuses and drops a zero relay fee.
    up: async ({ effects }) => {
      await bitcoinConfFile.update(
        effects,
        (conf) =>
          conf && {
            ...conf,
            raw: {
              ...conf.raw,
              limitancestorcount: undefined,
              limitdescendantcount: undefined,
              excessiveblocksize: undefined,
            },
          },
      )
    },
    down: ALLOW_DOWNGRADE ? async () => {} : IMPOSSIBLE,
  },
})
