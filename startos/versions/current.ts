import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '29.0.0:18',
  releaseNotes: {
    en_US: `- Backups now skip blockchain data and debug logs on every network while keeping settings and wallets.
- StartOS ignores invalid numbers in bitcoin.conf when it reads your settings.
- Clearing a peer list or transaction index now affects the selected network. Deleting test network blockchain data keeps its wallets.`,
    es_ES: `- Las copias de seguridad omiten los datos de la cadena de bloques y los registros de depuración de todas las redes, pero conservan la configuración y las carteras.
- StartOS ignora los números no válidos de bitcoin.conf al leer la configuración.
- Al borrar la lista de pares o el índice de transacciones, solo se modifica la red seleccionada. Al borrar los datos de la cadena de una red de pruebas, se conservan sus carteras.`,
    de_DE: `- Backups lassen Blockchain-Daten und Debug-Protokolle aller Netzwerke aus. Einstellungen und Wallets bleiben erhalten.
- StartOS ignoriert beim Einlesen der Einstellungen ungültige Zahlen in bitcoin.conf.
- Beim Löschen der Peer-Liste oder des Transaktionsindex ist nur das ausgewählte Netzwerk betroffen. Beim Löschen der Blockchain-Daten eines Testnetzes bleiben dessen Wallets erhalten.`,
    pl_PL: `- Kopie zapasowe pomijają dane łańcucha bloków i dzienniki debugowania we wszystkich sieciach, zachowując ustawienia i portfele.
- StartOS ignoruje nieprawidłowe liczby w bitcoin.conf podczas odczytu ustawień.
- Usunięcie listy węzłów lub indeksu transakcji dotyczy tylko wybranej sieci. Usunięcie danych łańcucha bloków sieci testowej nie usuwa jej portfeli.`,
    fr_FR: `- Les sauvegardes ignorent les données de la blockchain et les journaux de débogage de tous les réseaux, mais conservent les paramètres et les portefeuilles.
- StartOS ignore les nombres non valides dans bitcoin.conf lors de la lecture des paramètres.
- Effacer la liste des pairs ou l’index des transactions ne touche que le réseau sélectionné. Supprimer les données de la blockchain d’un réseau de test conserve ses portefeuilles.`,
  },
  migrations: {
    up: async () => {},
    down: IMPOSSIBLE,
  },
})
