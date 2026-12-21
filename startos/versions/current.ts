import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '29.0.0:18',
  releaseNotes: {
    en_US: `- Backups now leave out the blockchain data and debug.log for every network (mainnet, testnet3, testnet4, scalenet, chipnet and regtest), while keeping bitcoin.conf, store.json and wallet files.
- Numeric values read from bitcoin.conf are now validated after conversion so hand-edited invalid values fall back to defaults instead of NaN or Infinity.
- Tor SOCKS proxy configuration now uses the OS IP so onion-only mode stays compatible with start-sdk 5.`,
    es_ES: `- Las copias de seguridad ahora omiten los datos de blockchain y debug.log en todas las redes (mainnet, testnet3, testnet4, scalenet, chipnet y regtest), conservando bitcoin.conf, store.json y los archivos de cartera.
- Los valores numéricos leídos de bitcoin.conf ahora se validan tras la conversión para que valores inválidos editados a mano vuelvan al valor predeterminado en lugar de NaN o Infinity.
- La configuración del proxy SOCKS de Tor ahora usa la IP del sistema para mantener compatibilidad con start-sdk 5.`,
    de_DE: `- Backups lassen nun die Blockchain-Daten und debug.log für jedes Netzwerk aus (mainnet, testnet3, testnet4, scalenet, chipnet und regtest) und behalten bitcoin.conf, store.json sowie Wallet-Dateien.
- Aus bitcoin.conf gelesene Zahlenwerte werden nach der Umwandlung geprüft, sodass ungültige manuelle Werte auf Standardwerte zurückfallen statt NaN oder Infinity.
- Die Tor-SOCKS-Konfiguration nutzt nun die OS-IP für Kompatibilität mit start-sdk 5.`,
    pl_PL: `- Kopie zapasowe pomijają teraz dane blockchaina i debug.log dla każdej sieci (mainnet, testnet3, testnet4, scalenet, chipnet i regtest), zachowując bitcoin.conf, store.json i pliki portfeli.
- Wartości liczbowe z bitcoin.conf są sprawdzane po konwersji, dzięki czemu błędne ręczne wpisy wracają do wartości domyślnych zamiast NaN lub Infinity.
- Konfiguracja proxy SOCKS Tor używa teraz adresu IP systemu dla zgodności z start-sdk 5.`,
    fr_FR: `- Les sauvegardes excluent désormais les données de blockchain et debug.log pour chaque réseau (mainnet, testnet3, testnet4, scalenet, chipnet et regtest), tout en conservant bitcoin.conf, store.json et les fichiers de portefeuille.
- Les valeurs numériques lues depuis bitcoin.conf sont validées après conversion afin que les valeurs invalides reviennent aux défauts au lieu de NaN ou Infinity.
- La configuration du proxy SOCKS Tor utilise désormais l’IP du système pour rester compatible avec start-sdk 5.`,
  },
  migrations: {
    up: async () => {},
    down: IMPOSSIBLE,
  },
})
