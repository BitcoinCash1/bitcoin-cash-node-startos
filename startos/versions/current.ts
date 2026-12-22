import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '29.0.0:18',
  releaseNotes: {
    en_US: `- Backups now skip blockchain data and debug logs on every network while keeping settings and wallets. Data that older versions left in an existing backup is removed at the next backup.
- Fix: after restoring a backup, services that depend on BCHN are no longer told it is synced before it has caught up.
- StartOS ignores invalid numbers in bitcoin.conf when it reads your settings.
- Clearing a peer list or transaction index now affects the selected network. Deleting test network blockchain data keeps its wallets and needs the service to be stopped.`,
    es_ES: `- Las copias de seguridad omiten los datos de la cadena de bloques y los registros de depuración de todas las redes, pero conservan la configuración y las carteras. Los datos que versiones anteriores dejaron en una copia existente se eliminan en la próxima copia.
- Corrección: tras restaurar una copia de seguridad, los servicios que dependen de BCHN ya no lo ven como sincronizado antes de que se haya puesto al día.
- StartOS ignora los números no válidos de bitcoin.conf al leer la configuración.
- Al borrar la lista de pares o el índice de transacciones, solo se modifica la red seleccionada. Al borrar los datos de la cadena de una red de pruebas, se conservan sus carteras y el servicio debe estar detenido.`,
    de_DE: `- Backups lassen Blockchain-Daten und Debug-Protokolle aller Netzwerke aus. Einstellungen und Wallets bleiben erhalten. Daten, die ältere Versionen in einem bestehenden Backup hinterlassen haben, werden beim nächsten Backup entfernt.
- Korrektur: Nach dem Wiederherstellen eines Backups gilt BCHN für abhängige Dienste nicht mehr als synchronisiert, bevor es aufgeholt hat.
- StartOS ignoriert beim Einlesen der Einstellungen ungültige Zahlen in bitcoin.conf.
- Beim Löschen der Peer-Liste oder des Transaktionsindex ist nur das ausgewählte Netzwerk betroffen. Beim Löschen der Blockchain-Daten eines Testnetzes bleiben dessen Wallets erhalten, und der Dienst muss gestoppt sein.`,
    pl_PL: `- Kopie zapasowe pomijają dane łańcucha bloków i dzienniki debugowania we wszystkich sieciach, zachowując ustawienia i portfele. Dane pozostawione w istniejącej kopii przez starsze wersje są usuwane przy następnej kopii.
- Poprawka: po przywróceniu kopii zapasowej usługi zależne od BCHN nie widzą go już jako zsynchronizowanego, zanim nadrobi zaległości.
- StartOS ignoruje nieprawidłowe liczby w bitcoin.conf podczas odczytu ustawień.
- Usunięcie listy węzłów lub indeksu transakcji dotyczy tylko wybranej sieci. Usunięcie danych łańcucha bloków sieci testowej nie usuwa jej portfeli i wymaga zatrzymania usługi.`,
    fr_FR: `- Les sauvegardes ignorent les données de la blockchain et les journaux de débogage de tous les réseaux, mais conservent les paramètres et les portefeuilles. Les données laissées dans une sauvegarde existante par d’anciennes versions sont supprimées à la prochaine sauvegarde.
- Correction : après la restauration d’une sauvegarde, les services qui dépendent de BCHN ne le voient plus comme synchronisé avant qu’il ait rattrapé son retard.
- StartOS ignore les nombres non valides dans bitcoin.conf lors de la lecture des paramètres.
- Effacer la liste des pairs ou l’index des transactions ne touche que le réseau sélectionné. Supprimer les données de la blockchain d’un réseau de test conserve ses portefeuilles et demande que le service soit arrêté.`,
  },
  migrations: {
    up: async () => {},
    down: IMPOSSIBLE,
  },
})
