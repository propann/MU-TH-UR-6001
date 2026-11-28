# Mother Link RC2 — installation et démarrage autonome

## Architecture et limites
Pop!_OS (192.168.2.132) reste coordinateur et moteur local ; Windows (192.168.2.128) reste nœud distant. Ollama écoute uniquement sur loopback. Les deux agents peuvent écouter sur TCP 8766 sur leur IP respective. Le cockpit Windows utilise un certificat client indépendant, limité à la route GPU du nœud Linux. Les certificats serveur sont épinglés ; aucune clé privée n'est échangée. Réserver les deux IP dans le DHCP. Ne pas supprimer le tunnel historique avant recette complète. RC2 ne fusionne pas les VRAM et ne garantit pas encore Ollama avant ouverture de session.

## Mise à jour
1. Dans le workflow Mother Link du commit RC2 exact, attendre les cinq jobs réussis. Télécharger les artefacts mother-link-linux-amd64-rc2 et mother-link-windows-x64-rc2. Vérifier SHA256SUMS sous Linux et le CSV SHA256 sous Windows (les chemins du runner doivent être ramenés au dossier extrait ; vérifier chaque fichier avant exécution).
2. Sous Linux, sudo apt install ./mother-link_0.1.0~rc2_amd64.deb ; ne pas activer automatiquement le service tant que /etc/mother-link/node.json et les certificats ne sont pas prêts.
3. Windows : fermer le cockpit via Quitter l'interface, pas Ollama. Depuis le dossier extrait, Unblock-File du script vérifié puis .\upgrade-windows.ps1 (plan), puis .\upgrade-windows.ps1 -Apply. Les binaires précédents sont conservés et restaurés si une erreur est détectée. La configuration et les clés ne sont pas modifiées. Refaire le test TLS Linux -> Windows avant activation.
4. .\enable-windows.ps1 (plan), puis -Apply après recette. Vérifier Get-Service MotherLink, sc.exe qc MotherLink, sc.exe qfailure MotherLink, puis le raccourci de démarrage. Aucun changement de l'ancien lancement Ollama.

## Appairage cockpit -> Linux
Sur Windows, créer %LOCALAPPDATA%/MotherLink sous le compte interactif normal, vérifier que les autres comptes ordinaires n'ont pas accès au dossier, puis :
```powershell
& "C:\Program Files\MotherLink\mother-link.exe" identity -id desktop-002 -role client -out "$env:LOCALAPPDATA\MotherLink\identity"
```
Transférer uniquement identity.crt vers le coordinateur via SCP et vérifier son empreinte DER SHA256. Sur Linux, créer une identité serveur distincte dans un nouveau dossier sous /etc/mother-link, avec accès lecture du groupe mother-link, répertoires 0750, clé 0640 root:mother-link. Commande identity -id node-001 -role server -host 192.168.2.132 -out NOUVEAU_DOSSIER. Ne pas réutiliser l'identité client mother-core comme serveur. Transférer uniquement le certificat public serveur vers %LOCALAPPDATA%/MotherLink/peer.crt et vérifier son empreinte.
Créer peer.json dans ce même dossier Windows :
```json
{"nodeId":"node-001","url":"https://192.168.2.132:8766"}
```
Sur Linux, configurer /etc/mother-link/node.json avec NodeID node-001, Listen 192.168.2.132:8766, Cert et Key du serveur, ClientCA pointant vers le certificat public mother-core, TelemetryCA pointant vers le certificat public desktop-002, Models limité aux noms et digests locaux vérifiés. Tous les chemins absolus, fichiers lisibles par mother-link ; aucun accès à la clé client du coordinateur nécessaire. Vérifier nvidia-smi sous le compte système, vérifier le firewall Linux (autoriser uniquement Windows sur 8766, selon le gestionnaire effectivement utilisé), puis sudo systemctl enable --now mother-link. Ne pas modifier le firewall à l'aveugle. Tester le cockpit et son retour après arrêt/reprise du service Linux.

## Critères de recette
- Les deux GPU sont visibles avec leurs mesures réelles ; état indisponible si sonde échoue, hors ligne si réseau coupé.
- Le certificat desktop est refusé pour /api/generate et /v1/node ; un certificat inconnu échoue au handshake.
- Inférence Linux -> Windows réussie, puis streaming. Vérifier l'intégration du coordinateur sur une instance isolée avant modification de SuperIA/Obsidian.
- Redémarrer une machine à la fois, puis les deux ; vérifier retour sans terminal après login Windows. Tester coupure Wi-Fi et fermeture du cockpit.
- Le moteur Windows avant login n'est pas garanti : ne pas installer Engine sous LocalService avec le binaire Ollama du profil utilisateur. Conserver le lancement existant jusqu'à qualification dédiée.
- Retour arrière : désactiver les nouveaux services si nécessaire, rétablir les binaires sauvegardés, conserver les clés et l'ancien tunnel.

## État
RC2 candidat, aucun test physique RC2 encore réalisé. L'interface prend en charge un pair distant configuré, pas encore une découverte automatique de tout le réseau.

## Résultats CI et opérateur — 28 novembre 2026
- Workflow 46141835375, commit f503d20 : cinq jobs réussis (windows-desktop 73 s, coordinator 16 s, package-windows 80 s, qualification 94 s, package-linux 38 s). Avertissements de dépréciation Node.js 20 des actions GitHub, non bloquants.
- Téléchargement direct Linux du paquet RC2 par gh, SHA256SUMS vérifié avec succès. Installation RC2 et télémétrie physique encore non confirmées. La qualification CI ne prouve pas le démarrage autonome ni la sécurité de bout en bout du nouveau cockpit.
- 12:57 : upgrade Debian RC1 -> RC2 réussi. Sonde NVIDIA sous compte système mother-link réussie : RTX 3060 Ti, 545/8192 MiB, 27 °C, 22 W, 0 % GPU, pilote 595.104.02. Identité serveur node-001 générée pour 192.168.2.132, empreinte e58de64b8567fac2b362ef8238cad242873149b1e6735b2b1a9c8cddde92ec93. Répertoire 0750 root:mother-link, clé 0640 root:mother-link. Agent Linux pas encore démarré ; accès GPU via service et cockpit non encore démontrés.
- 13:08 : mise à jour physique Windows RC2 réussie via upgrade-windows.ps1 après RemoteSigned limité au processus. Sauvegarde des binaires confirmée. enable-windows.ps1 : trois opérations SCM réussies, delayed-auto, récupération et raccourci login configurés. Service Running, cockpit RC2 affiche RTX 4060 Ti, 1041/16380 MiB, 0 %, 50,64 °C, 15,48 W, Ollama 10 modèles, distant non appairé, actualisation 5 s. Appairage cockpit -> Linux et redémarrage physique encore non validés. Ancien tunnel conservé.
- 13:13 : certificat desktop-002 échangé et empreinte vérifiée dans les deux sens ; configuration Linux avec sept modèles et TelemetryCA installée. Activation systemd échoue (exit 1, auto-restart), ss confirme docker-proxy déjà en écoute sur 192.168.2.132:8766 et 127.0.0.1:8766 ; curl vers ce port échoue avec wrong version number. Conflit de port identifié, diagnostic exact du processus à confirmer via journalctl. Correctif opérateur proposé : arrêter mother-link, vérifier disponibilité 8767, modifier Listen Linux et peer.json Windows vers 8767, relancer et tester. Le certificat IP reste valable ; ne pas toucher Docker ni au port Windows 8766. UFW inactif, filtrage dédié Linux reste à qualifier. Résultat du correctif pas encore observé.
- 13:15–13:16 : conflit Docker résolu en déplaçant uniquement node-001 vers 192.168.2.132:8767 ; service systemd enabled/active, PID 462102, mémoire 3,8 MiB, listener confirmé. GET /v1/gpu via identité mother-core réussi : node-001 available, RTX 3060 Ti, 538/8192 MiB, 0 %, 27 °C, 22,09 W. peer.json Windows modifié vers 8767. Affichage physique distant avec certificat desktop-002, restriction de ses routes, filtrage Linux et redémarrage restent à vérifier. Port Windows 8766 inchangé ; Docker préservé.
- 13:17–13:20 : cockpit RC2 affiche GPU local, distant hors ligne/appairage invalide. TCP Windows vers Linux:8767 validé, configuration peer.json et fichiers PEM présents, empreintes vérifiées. Journal Linux : EOF compatible avec Test-NetConnection, aucune autre tentative régulière observée. Schannel utilisé par curl Windows ; cause exacte du client C# non démontrée. ACL de la clé desktop contient CodexSandboxUsers et SID supplémentaire en modification héritée ; prévoir restriction au compte utilisateur, SYSTEM, administrateurs avant poursuite. RC3 candidat remplace client TLS C# par commande Go telemetry -dir, conserve mTLS, vérification identité et fraîcheur, affiche erreurs, ajoute test TLS. Artefacts RC3 séparés ; ne pas déployer avant CI verte. Aucune modification du serveur Linux requise pour tester le client RC3.
