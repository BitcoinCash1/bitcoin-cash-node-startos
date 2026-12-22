import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '29.0.0:19',
  releaseNotes: {
    en_US: `- Fix: after restoring a backup, services that depend on BCHN are no longer told it is synced before it has caught up.
- Blockchain data and logs left in an existing backup by older versions are removed at the next backup.`,
    es_ES: `- Corrección: tras restaurar una copia de seguridad, los servicios que dependen de BCHN ya no lo ven como sincronizado antes de que se haya puesto al día.
- Los datos de blockchain y registros que versiones anteriores dejaron en una copia de seguridad existente se eliminan en la próxima copia.`,
    de_DE: `- Korrektur: Nach dem Wiederherstellen eines Backups gilt BCHN für abhängige Dienste nicht mehr als synchronisiert, bevor es aufgeholt hat.
- Blockchain-Daten und Logs, die ältere Versionen in einem bestehenden Backup hinterlassen haben, werden beim nächsten Backup entfernt.`,
    pl_PL: `- Poprawka: po przywróceniu kopii zapasowej usługi zależne od BCHN nie widzą go już jako zsynchronizowanego, zanim nadrobi zaległości.
- Dane blockchaina i logi pozostawione w istniejącej kopii zapasowej przez starsze wersje są usuwane przy następnej kopii.`,
    fr_FR: `- Correction : après la restauration d’une sauvegarde, les services qui dépendent de BCHN ne le voient plus comme synchronisé avant qu’il ait rattrapé son retard.
- Les données de blockchain et les journaux laissés dans une sauvegarde existante par d’anciennes versions sont supprimés à la prochaine sauvegarde.`,
  },
  migrations: {
    up: async () => {},
    down: IMPOSSIBLE,
  },
})
