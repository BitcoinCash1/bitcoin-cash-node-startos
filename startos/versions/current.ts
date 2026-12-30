import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import { removeExcessiveBlockSize } from '../fileModels/bitcoin.conf'

export const current = VersionInfo.of({
  version: '29.2.0:0',
  releaseNotes: {
    en_US: `- Updates Bitcoin Cash Node from 29.0.0 to 29.2.0. Full release notes: https://github.com/bitcoin-cash-node/bitcoin-cash-node/releases/tag/v29.1.0 and https://github.com/bitcoin-cash-node/bitcoin-cash-node/releases/tag/v29.2.0
- The built-in wallet and signing RPC calls now use Schnorr signatures. If a tool or a multisig cosigner of yours uses ECDSA signatures, add signschnorr=0 to bitcoin.conf.
- Excessive Block Size is gone from Mempool & Block Policy. The package removes saved values from bitcoin.conf and its direct includes in the data volume. Remove excessiveblocksize from any includes outside the data volume before updating. The block size limit follows the consensus rules.
- The RPC call getexcessiveblock no longer exists.`,
    es_ES: `- Actualiza Bitcoin Cash Node de 29.0.0 a 29.2.0. Notas de la versión completas: https://github.com/bitcoin-cash-node/bitcoin-cash-node/releases/tag/v29.1.0 y https://github.com/bitcoin-cash-node/bitcoin-cash-node/releases/tag/v29.2.0
- La cartera integrada y las llamadas RPC de firma usan ahora firmas Schnorr. Si una herramienta o un cofirmante multifirma usa firmas ECDSA, añada signschnorr=0 a bitcoin.conf.
- Excessive Block Size desaparece de Mempool & Block Policy. El paquete elimina los valores guardados en bitcoin.conf y en los archivos que este incluye directamente en el volumen de datos. Antes de actualizar, elimine excessiveblocksize de los archivos incluidos que estén fuera de ese volumen. El límite del tamaño de bloque sigue las reglas de consenso.
- La llamada RPC getexcessiveblock ya no existe.`,
    de_DE: `- Aktualisiert Bitcoin Cash Node von 29.0.0 auf 29.2.0. Vollständige Versionshinweise: https://github.com/bitcoin-cash-node/bitcoin-cash-node/releases/tag/v29.1.0 und https://github.com/bitcoin-cash-node/bitcoin-cash-node/releases/tag/v29.2.0
- Die eingebaute Wallet und die RPC-Aufrufe zum Signieren verwenden jetzt Schnorr-Signaturen. Wenn ein Werkzeug oder ein Multisig-Mitunterzeichner ECDSA-Signaturen verwendet, tragen Sie signschnorr=0 in bitcoin.conf ein.
- Excessive Block Size entfällt aus Mempool & Block Policy. Das Paket entfernt gespeicherte Werte aus bitcoin.conf und direkt eingebundenen Dateien im Datenvolume. Entfernen Sie vor dem Update excessiveblocksize aus eingebundenen Dateien außerhalb dieses Volumes. Die Grenze der Blockgröße folgt den Konsensregeln.
- Den RPC-Aufruf getexcessiveblock gibt es nicht mehr.`,
    pl_PL: `- Aktualizuje Bitcoin Cash Node z 29.0.0 do 29.2.0. Pełne informacje o wydaniu: https://github.com/bitcoin-cash-node/bitcoin-cash-node/releases/tag/v29.1.0 i https://github.com/bitcoin-cash-node/bitcoin-cash-node/releases/tag/v29.2.0
- Wbudowany portfel i wywołania RPC do podpisywania używają teraz podpisów Schnorra. Jeśli narzędzie lub współsygnatariusz multisig używa podpisów ECDSA, dodaj signschnorr=0 do bitcoin.conf.
- Excessive Block Size znika z Mempool & Block Policy. Pakiet usuwa zapisane wartości z bitcoin.conf i plików dołączonych bezpośrednio z woluminu danych. Przed aktualizacją usuń excessiveblocksize z dołączonych plików spoza tego woluminu. Limit rozmiaru bloku wynika z reguł konsensusu.
- Wywołanie RPC getexcessiveblock już nie istnieje.`,
    fr_FR: `- Met à jour Bitcoin Cash Node de 29.0.0 à 29.2.0. Notes de version complètes : https://github.com/bitcoin-cash-node/bitcoin-cash-node/releases/tag/v29.1.0 et https://github.com/bitcoin-cash-node/bitcoin-cash-node/releases/tag/v29.2.0
- Le portefeuille intégré et les appels RPC de signature utilisent désormais des signatures Schnorr. Si un outil ou un cosignataire multisig utilise des signatures ECDSA, ajoutez signschnorr=0 à bitcoin.conf.
- Excessive Block Size disparaît de Mempool & Block Policy. Le paquet supprime les valeurs enregistrées dans bitcoin.conf et les fichiers qu’il inclut directement dans le volume de données. Supprimez excessiveblocksize des fichiers inclus en dehors de ce volume avant la mise à jour. La limite de taille des blocs suit les règles de consensus.
- L’appel RPC getexcessiveblock n’existe plus.`,
  },
  migrations: {
    up: async ({ effects }) => {
      await removeExcessiveBlockSize(effects)
    },
    down: IMPOSSIBLE,
  },
})
