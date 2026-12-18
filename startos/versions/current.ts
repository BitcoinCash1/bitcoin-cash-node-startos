import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import { bitcoinConfFile } from '../fileModels/bitcoin.conf'

/**
 * Whether users may downgrade from this release to an earlier one. Set it per
 * release: `true` only when earlier versions can still read the data this one
 * leaves behind, `false` when this release is one-way.
 */
const ALLOW_DOWNGRADE = false

export const current = VersionInfo.of({
  version: '29.2.0:2',
  releaseNotes: {
    en_US: `- Updates Bitcoin Cash Node to 29.2.0.
- New Node Settings → Software Expiry. Each BCHN release turns off its RPC when the next network upgrade activates, which stops every service that uses this node; turning the setting off brings the RPC back, and the RPC health check now says when a release has expired. On chipnet, the 2027 upgrade (Faster Blocks) activated on 15 November 2026 and no BCHN release follows it yet, so a chipnet node stays at the last block before it until BCHN ships one.
- The Excessive Block Size setting is removed: BCHN 29.2.0 no longer has it and will not start with it set, so a saved value is cleared.
- Services that use this node, such as Fulcrum BCH, BCH Explorer and the BCH mining pools, now read its network and RPC login from a separate shared location, without access to its blockchain data or configuration. Update those services too.
- ZeroMQ notifications are no longer reachable from your local network; services on this server still receive them.
- A new install generates its RPC password with a cryptographically secure random generator.
- Node Info and View RPC Credentials show each value in its own labelled field. The password stays hidden until you reveal it.
- Delete Test Network Data starts with no network selected, and several settings explain what each choice does.
- Any leftover Ancestor Limit or Descendant Limit value is cleared, and a Prune Target from 2 to 549 is saved as 550 MiB, the smallest BCHN accepts. A node that would not start because of either starts again.
- Backups leave out the blockchain, peer and mempool files of every network, not only mainnet, and the debug log too. Before, a node that had run a test network backed up that chain whole.
- A number setting in bitcoin.conf edited by hand to something that is not a number now falls back to its default instead of being written back as NaN.`,
    es_ES: `- Actualiza Bitcoin Cash Node a la versión 29.2.0.
- Nuevo ajuste Ajustes del nodo → Caducidad del software. Cada versión de BCHN desactiva su RPC cuando se activa la siguiente actualización de la red, lo que detiene todos los servicios que usan este nodo; desactivar el ajuste recupera el RPC, y la comprobación de estado del RPC ahora indica cuándo ha caducado una versión. En chipnet, la actualización de 2027 (bloques más rápidos) se activó el 15 de noviembre de 2026 y ninguna versión de BCHN la sigue todavía, así que un nodo de chipnet se queda en el último bloque anterior hasta que BCHN publique una.
- Se elimina el ajuste Tamaño de bloque excesivo: BCHN 29.2.0 ya no lo tiene y no arranca si está definido, así que se borra cualquier valor guardado.
- Los servicios que usan este nodo, como Fulcrum BCH, BCH Explorer y los pools de minería de BCH, ahora leen su red y su acceso RPC desde una ubicación compartida aparte, sin acceso a sus datos de blockchain ni a su configuración. Actualiza también esos servicios.
- Las notificaciones de ZeroMQ ya no son accesibles desde tu red local; los servicios de este servidor siguen recibiéndolas.
- Una instalación nueva genera su contraseña RPC con un generador aleatorio criptográficamente seguro.
- Información del nodo y Ver credenciales RPC muestran cada valor en su propio campo con nombre. La contraseña permanece oculta hasta que la revelas.
- Borrar datos de redes de prueba empieza sin ninguna red seleccionada, y varios ajustes explican qué hace cada opción.
- Se borra cualquier valor que quedara de Ancestor Limit o Descendant Limit, y un Objetivo de poda de 2 a 549 se guarda como 550 MiB, el mínimo que acepta BCHN. Un nodo que no arrancaba por alguno de ellos vuelve a arrancar.
- Las copias de seguridad dejan fuera los archivos de blockchain, pares y mempool de todas las redes, no solo de mainnet, y también el registro de depuración. Antes, un nodo que había usado una red de pruebas copiaba esa cadena entera.
- Un ajuste numérico de bitcoin.conf editado a mano con algo que no es un número vuelve ahora a su valor por defecto en lugar de guardarse como NaN.`,
    de_DE: `- Aktualisiert Bitcoin Cash Node auf Version 29.2.0.
- Neu: Knoteneinstellungen → Software-Ablauf. Jede BCHN-Version schaltet ihre RPC-Schnittstelle ab, sobald das nächste Netzwerk-Upgrade aktiv wird, und damit jeden Dienst, der diesen Knoten nutzt; das Ausschalten der Option bringt die RPC-Schnittstelle zurück, und die RPC-Statusprüfung meldet jetzt, wenn eine Version abgelaufen ist. Auf Chipnet wurde das Upgrade 2027 (schnellere Blöcke) am 15. November 2026 aktiv, und noch keine BCHN-Version folgt ihm; ein Chipnet-Knoten bleibt daher beim letzten Block davor stehen, bis BCHN eine veröffentlicht.
- Die Einstellung Übermäßige Blockgröße entfällt: BCHN 29.2.0 kennt sie nicht mehr und startet nicht, wenn sie gesetzt ist; ein gespeicherter Wert wird gelöscht.
- Dienste, die diesen Knoten nutzen, etwa Fulcrum BCH, BCH Explorer und die BCH-Mining-Pools, lesen sein Netzwerk und seinen RPC-Zugang jetzt aus einem eigenen gemeinsamen Bereich, ohne Zugriff auf seine Blockchain-Daten oder seine Konfiguration. Aktualisieren Sie diese Dienste ebenfalls.
- ZeroMQ-Benachrichtigungen sind nicht mehr aus Ihrem lokalen Netzwerk erreichbar; Dienste auf diesem Server erhalten sie weiterhin.
- Eine Neuinstallation erzeugt ihr RPC-Passwort mit einem kryptografisch sicheren Zufallsgenerator.
- Knoteninformationen und RPC-Zugangsdaten anzeigen zeigen jeden Wert in einem eigenen beschrifteten Feld. Das Passwort bleibt verborgen, bis Sie es einblenden.
- Testnetzwerk-Daten löschen beginnt ohne ausgewähltes Netz, und mehrere Einstellungen erklären, was jede Auswahl bewirkt.
- Ein verbliebener Wert für Ancestor Limit oder Descendant Limit wird gelöscht, und ein Pruning-Ziel von 2 bis 549 wird als 550 MiB gespeichert, das kleinste, das BCHN akzeptiert. Ein Knoten, der deshalb nicht startete, startet wieder.
- Sicherungen lassen die Blockchain-, Peer- und Mempool-Dateien jedes Netzes aus, nicht nur die von Mainnet, und auch das Debug-Log. Bisher sicherte ein Knoten, der ein Testnetz genutzt hatte, dessen ganze Chain mit.
- Eine Zahleneinstellung in bitcoin.conf, die von Hand auf etwas gesetzt wurde, das keine Zahl ist, fällt jetzt auf ihren Standardwert zurück, statt als NaN zurückgeschrieben zu werden.`,
    pl_PL: `- Aktualizuje Bitcoin Cash Node do wersji 29.2.0.
- Nowe ustawienie Ustawienia węzła → Wygasanie oprogramowania. Każda wersja BCHN wyłącza swoje RPC, gdy aktywuje się następna aktualizacja sieci, co zatrzymuje wszystkie usługi korzystające z tego węzła; wyłączenie ustawienia przywraca RPC, a kontrola stanu RPC informuje teraz, kiedy wersja wygasła. Na chipnecie aktualizacja 2027 (szybsze bloki) aktywowała się 15 listopada 2026 i żadna wersja BCHN jeszcze jej nie obsługuje, więc węzeł chipnetu zatrzymuje się na ostatnim bloku przed nią, dopóki BCHN nie wyda nowej wersji.
- Usunięto ustawienie Nadmierny rozmiar bloku: BCHN 29.2.0 już go nie ma i nie uruchamia się, gdy jest ustawione, więc zapisana wartość zostaje usunięta.
- Usługi korzystające z tego węzła, takie jak Fulcrum BCH, BCH Explorer i pule wydobywcze BCH, odczytują teraz jego sieć i dane logowania RPC z osobnego, wspólnego miejsca, bez dostępu do jego danych blockchaina i konfiguracji. Zaktualizuj również te usługi.
- Powiadomienia ZeroMQ nie są już dostępne z sieci lokalnej; usługi na tym serwerze nadal je otrzymują.
- Nowa instalacja generuje hasło RPC za pomocą kryptograficznie bezpiecznego generatora losowego.
- Informacje o węźle i Pokaż dane uwierzytelniające RPC pokazują każdą wartość w osobnym, opisanym polu. Hasło pozostaje ukryte, dopóki go nie odkryjesz.
- Usuń dane sieci testowych zaczyna się bez zaznaczonej sieci, a kilka ustawień wyjaśnia, co oznacza każdy wybór.
- Pozostała wartość Ancestor Limit lub Descendant Limit jest usuwana, a Cel przycinania od 2 do 549 jest zapisywany jako 550 MiB, najmniejsza wartość akceptowana przez BCHN. Węzeł, który z tego powodu się nie uruchamiał, znów się uruchamia.
- Kopie zapasowe pomijają pliki blockchaina, peerów i mempoola każdej sieci, nie tylko mainnetu, a także dziennik debugowania. Wcześniej węzeł, który korzystał z sieci testowej, kopiował cały jej łańcuch.
- Ustawienie liczbowe w bitcoin.conf ręcznie zmienione na coś, co nie jest liczbą, wraca teraz do wartości domyślnej, zamiast zostać zapisane jako NaN.`,
    fr_FR: `- Met à jour Bitcoin Cash Node vers la version 29.2.0.
- Nouveau réglage Paramètres du nœud → Expiration du logiciel. Chaque version de BCHN désactive son RPC lorsque la prochaine mise à niveau du réseau s'active, ce qui arrête tous les services qui utilisent ce nœud ; désactiver le réglage rétablit le RPC, et le contrôle de santé du RPC indique désormais quand une version a expiré. Sur chipnet, la mise à niveau de 2027 (blocs plus rapides) s'est activée le 15 novembre 2026 et aucune version de BCHN ne la suit encore : un nœud chipnet reste donc au dernier bloc qui la précède jusqu'à ce que BCHN en publie une.
- Le réglage Taille de bloc excessive est supprimé : BCHN 29.2.0 ne l'a plus et refuse de démarrer s'il est défini, donc une valeur enregistrée est effacée.
- Les services qui utilisent ce nœud, comme Fulcrum BCH, BCH Explorer et les pools de minage BCH, lisent désormais son réseau et ses identifiants RPC depuis un emplacement partagé distinct, sans accès à ses données de blockchain ni à sa configuration. Mettez aussi ces services à jour.
- Les notifications ZeroMQ ne sont plus accessibles depuis votre réseau local ; les services de ce serveur continuent de les recevoir.
- Une nouvelle installation génère son mot de passe RPC avec un générateur aléatoire cryptographiquement sûr.
- Informations sur le nœud et Afficher les identifiants RPC présentent chaque valeur dans son propre champ nommé. Le mot de passe reste masqué jusqu'à ce que vous l'affichiez.
- Supprimer les données des réseaux de test commence sans aucun réseau sélectionné, et plusieurs paramètres expliquent l'effet de chaque choix.
- Toute valeur restante d'Ancestor Limit ou de Descendant Limit est effacée, et une Cible d'élagage de 2 à 549 est enregistrée comme 550 Mio, la plus petite qu'accepte BCHN. Un nœud qui ne démarrait pas pour l'une de ces raisons redémarre.
- Les sauvegardes laissent de côté les fichiers de blockchain, de pairs et de mempool de chaque réseau, pas seulement ceux de mainnet, ainsi que le journal de débogage. Auparavant, un nœud ayant utilisé un réseau de test sauvegardait toute cette chaîne.
- Un réglage numérique de bitcoin.conf modifié à la main avec une valeur qui n'est pas un nombre revient désormais à sa valeur par défaut au lieu d'être réécrit en NaN.`,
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
