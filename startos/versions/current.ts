import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import { bitcoinConfFile } from '../fileModels/bitcoin.conf'

/**
 * Whether users may downgrade from this release to an earlier one. Set it per
 * release: `true` only when earlier versions can still read the data this one
 * leaves behind, `false` when this release is one-way.
 */
const ALLOW_DOWNGRADE = false

export const current = VersionInfo.of({
  version: '29.2.0:3',
  releaseNotes: {
    en_US: `- Delete Test Network Data now removes only blocks, chainstate and indexes. Before, it removed the whole folder of the test network, wallets included. The service must be stopped first, so the node cannot write to the data that is being deleted.
- Delete Peer List and Delete Transaction Index now act on the selected network. Before, they always acted on mainnet.
- Backups now keep a wallet that has the same name as a blockchain folder, such as blocks. Before, that wallet was left out.`,
    es_ES: `- Borrar datos de redes de prueba ahora elimina solo los bloques, el chainstate y los índices. Antes eliminaba toda la carpeta de la red de pruebas, incluidas las carteras. El servicio debe estar detenido, para que el nodo no escriba en los datos que se borran.
- Al borrar la lista de pares o el índice de transacciones se modifica ahora la red seleccionada. Antes siempre se modificaba mainnet.
- Las copias de seguridad conservan ahora una cartera que se llama igual que una carpeta de la blockchain, como blocks. Antes esa cartera quedaba fuera.`,
    de_DE: `- Testnetzwerk-Daten löschen entfernt jetzt nur noch Blöcke, Chainstate und Indizes. Bisher wurde der ganze Ordner des Testnetzwerks gelöscht, einschließlich der Wallets. Der Dienst muss dafür gestoppt sein, damit der Knoten nicht in die Daten schreibt, die gelöscht werden.
- Das Löschen der Peer-Liste oder des Transaktionsindex betrifft jetzt das ausgewählte Netzwerk. Bisher war immer Mainnet betroffen.
- Sicherungen enthalten jetzt auch eine Wallet, die wie ein Blockchain-Ordner heißt, etwa blocks. Bisher fehlte diese Wallet.`,
    pl_PL: `- Usuń dane sieci testowych usuwa teraz tylko bloki, chainstate i indeksy. Wcześniej usuwało cały folder sieci testowej, razem z portfelami. Usługa musi być zatrzymana, aby węzeł nie zapisywał do usuwanych danych.
- Usunięcie listy peerów lub indeksu transakcji dotyczy teraz wybranej sieci. Wcześniej zawsze dotyczyło mainnetu.
- Kopie zapasowe zachowują teraz portfel o takiej samej nazwie jak folder blockchaina, na przykład blocks. Wcześniej taki portfel był pomijany.`,
    fr_FR: `- Supprimer les données des réseaux de test ne supprime plus que les blocs, le chainstate et les index. Auparavant, tout le dossier du réseau de test était supprimé, portefeuilles compris. Le service doit être arrêté, afin que le nœud n'écrive pas dans les données supprimées.
- Supprimer la liste des pairs ou l'index des transactions agit désormais sur le réseau sélectionné. Auparavant, c'était toujours mainnet.
- Les sauvegardes conservent désormais un portefeuille qui porte le même nom qu'un dossier de la blockchain, comme blocks. Auparavant, ce portefeuille était laissé de côté.`,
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
