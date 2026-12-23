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
- Requires StartOS 0.4.3 or newer.`,
    es_ES: `- Corrección: tras restaurar una copia de seguridad, los servicios que dependen de BCHN ya no lo ven como sincronizado antes de que se haya puesto al día.
- Los datos de la cadena de bloques y los registros de depuración que versiones anteriores dejaron en una copia existente se eliminan en la próxima copia.
- Corrección: la actualización ya no falla si una versión anterior guardó una Comisión mínima de retransmisión de 0. Se usa la comisión predeterminada.
- Requiere StartOS 0.4.3 o posterior.`,
    de_DE: `- Korrektur: Nach dem Wiederherstellen eines Backups gilt BCHN für abhängige Dienste nicht mehr als synchronisiert, bevor es aufgeholt hat.
- Blockchain-Daten und Debug-Protokolle, die ältere Versionen in einem bestehenden Backup hinterlassen haben, werden beim nächsten Backup entfernt.
- Korrektur: Die Aktualisierung schlägt nicht mehr fehl, wenn eine ältere Version eine Mindest-Relaygebühr von 0 gespeichert hat. Stattdessen gilt die Standardgebühr.
- Erfordert StartOS 0.4.3 oder neuer.`,
    pl_PL: `- Poprawka: po przywróceniu kopii zapasowej usługi zależne od BCHN nie widzą go już jako zsynchronizowanego, zanim nadrobi zaległości.
- Dane łańcucha bloków i dzienniki debugowania pozostawione w istniejącej kopii przez starsze wersje są usuwane przy następnej kopii.
- Poprawka: aktualizacja nie kończy się już błędem, gdy starsza wersja zapisała Minimalną opłatę przekazywania równą 0. Używana jest wtedy opłata domyślna.
- Wymaga StartOS 0.4.3 lub nowszego.`,
    fr_FR: `- Correction : après la restauration d’une sauvegarde, les services qui dépendent de BCHN ne le voient plus comme synchronisé avant qu’il ait rattrapé son retard.
- Les données de la blockchain et les journaux de débogage laissés dans une sauvegarde existante par d’anciennes versions sont supprimés à la prochaine sauvegarde.
- Correction : la mise à jour n’échoue plus lorsqu’une ancienne version avait enregistré des Frais de relais minimaux de 0. Les frais par défaut sont alors utilisés.
- Nécessite StartOS 0.4.3 ou plus récent.`,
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
