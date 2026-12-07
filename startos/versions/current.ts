import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import { bitcoinConfFile } from '../fileModels/bitcoin.conf'

/**
 * Whether users may downgrade from this release to an earlier one. Set it per
 * release: `true` only when earlier versions can still read the data this one
 * leaves behind, `false` when this release is one-way.
 */
const ALLOW_DOWNGRADE = false

export const current = VersionInfo.of({
  version: '29.2.0:1',
  releaseNotes: {
    en_US: `- Updates Bitcoin Cash Node to 29.2.0.
- Services that use this node, such as Fulcrum BCH, BCH Explorer and the BCH mining pools, now read its network and RPC login from a separate shared location, without access to its blockchain data or configuration. Update those services too.
- ZeroMQ notifications are no longer reachable from your local network; services on this server still receive them.
- A new install generates its RPC password with a cryptographically secure random generator.
- Node Info and View RPC Credentials show each value in its own labelled field. The password stays hidden until you reveal it.
- Delete Test Network Data starts with no network selected, and several settings explain what each choice does.
- Any leftover Ancestor Limit or Descendant Limit value is cleared, and a Prune Target from 2 to 549 is saved as 550 MiB, the smallest BCHN accepts. A node that would not start because of either starts again.`,
    es_ES: `- Actualiza Bitcoin Cash Node a la versión 29.2.0.
- Los servicios que usan este nodo, como Fulcrum BCH, BCH Explorer y los pools de minería de BCH, ahora leen su red y su acceso RPC desde una ubicación compartida aparte, sin acceso a sus datos de blockchain ni a su configuración. Actualiza también esos servicios.
- Las notificaciones de ZeroMQ ya no son accesibles desde tu red local; los servicios de este servidor siguen recibiéndolas.
- Una instalación nueva genera su contraseña RPC con un generador aleatorio criptográficamente seguro.
- Información del nodo y Ver credenciales RPC muestran cada valor en su propio campo con nombre. La contraseña permanece oculta hasta que la revelas.
- Borrar datos de redes de prueba empieza sin ninguna red seleccionada, y varios ajustes explican qué hace cada opción.
- Se borra cualquier valor que quedara de Ancestor Limit o Descendant Limit, y un Objetivo de poda de 2 a 549 se guarda como 550 MiB, el mínimo que acepta BCHN. Un nodo que no arrancaba por alguno de ellos vuelve a arrancar.`,
    de_DE: `- Aktualisiert Bitcoin Cash Node auf Version 29.2.0.
- Dienste, die diesen Knoten nutzen, etwa Fulcrum BCH, BCH Explorer und die BCH-Mining-Pools, lesen sein Netzwerk und seinen RPC-Zugang jetzt aus einem eigenen gemeinsamen Bereich, ohne Zugriff auf seine Blockchain-Daten oder seine Konfiguration. Aktualisieren Sie diese Dienste ebenfalls.
- ZeroMQ-Benachrichtigungen sind nicht mehr aus Ihrem lokalen Netzwerk erreichbar; Dienste auf diesem Server erhalten sie weiterhin.
- Eine Neuinstallation erzeugt ihr RPC-Passwort mit einem kryptografisch sicheren Zufallsgenerator.
- Knoteninformationen und RPC-Zugangsdaten anzeigen zeigen jeden Wert in einem eigenen beschrifteten Feld. Das Passwort bleibt verborgen, bis Sie es einblenden.
- Testnetzwerk-Daten löschen beginnt ohne ausgewähltes Netz, und mehrere Einstellungen erklären, was jede Auswahl bewirkt.
- Ein verbliebener Wert für Ancestor Limit oder Descendant Limit wird gelöscht, und ein Pruning-Ziel von 2 bis 549 wird als 550 MiB gespeichert, das kleinste, das BCHN akzeptiert. Ein Knoten, der deshalb nicht startete, startet wieder.`,
    pl_PL: `- Aktualizuje Bitcoin Cash Node do wersji 29.2.0.
- Usługi korzystające z tego węzła, takie jak Fulcrum BCH, BCH Explorer i pule wydobywcze BCH, odczytują teraz jego sieć i dane logowania RPC z osobnego, wspólnego miejsca, bez dostępu do jego danych blockchaina i konfiguracji. Zaktualizuj również te usługi.
- Powiadomienia ZeroMQ nie są już dostępne z sieci lokalnej; usługi na tym serwerze nadal je otrzymują.
- Nowa instalacja generuje hasło RPC za pomocą kryptograficznie bezpiecznego generatora losowego.
- Informacje o węźle i Pokaż dane uwierzytelniające RPC pokazują każdą wartość w osobnym, opisanym polu. Hasło pozostaje ukryte, dopóki go nie odkryjesz.
- Usuń dane sieci testowych zaczyna się bez zaznaczonej sieci, a kilka ustawień wyjaśnia, co oznacza każdy wybór.
- Pozostała wartość Ancestor Limit lub Descendant Limit jest usuwana, a Cel przycinania od 2 do 549 jest zapisywany jako 550 MiB, najmniejsza wartość akceptowana przez BCHN. Węzeł, który z tego powodu się nie uruchamiał, znów się uruchamia.`,
    fr_FR: `- Met à jour Bitcoin Cash Node vers la version 29.2.0.
- Les services qui utilisent ce nœud, comme Fulcrum BCH, BCH Explorer et les pools de minage BCH, lisent désormais son réseau et ses identifiants RPC depuis un emplacement partagé distinct, sans accès à ses données de blockchain ni à sa configuration. Mettez aussi ces services à jour.
- Les notifications ZeroMQ ne sont plus accessibles depuis votre réseau local ; les services de ce serveur continuent de les recevoir.
- Une nouvelle installation génère son mot de passe RPC avec un générateur aléatoire cryptographiquement sûr.
- Informations sur le nœud et Afficher les identifiants RPC présentent chaque valeur dans son propre champ nommé. Le mot de passe reste masqué jusqu'à ce que vous l'affichiez.
- Supprimer les données des réseaux de test commence sans aucun réseau sélectionné, et plusieurs paramètres expliquent l'effet de chaque choix.
- Toute valeur restante d'Ancestor Limit ou de Descendant Limit est effacée, et une Cible d'élagage de 2 à 549 est enregistrée comme 550 Mio, la plus petite qu'accepte BCHN. Un nœud qui ne démarrait pas pour l'une de ces raisons redémarre.`,
  },
  migrations: {
    // Repeats 29.0.0:13 for installs that skip it (29.2.0:0 and 29.0.0:14-17
    // sort above it): BCHN rejects both keys, and the write also raises a
    // prune target BCHN refuses and drops a zero relay fee.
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
            },
          },
      )
    },
    down: ALLOW_DOWNGRADE ? async () => {} : IMPOSSIBLE,
  },
})
