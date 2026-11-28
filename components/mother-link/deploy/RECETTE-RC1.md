# Mother Link 0.1 RC1 — recette opérateur et retour arrière

## Préconditions
- Aucun déploiement sur les installations actives avant CI verte du commit exact, vérification des empreintes des artefacts, lecture de la documentation et sauvegarde des configurations existantes.
- Le serveur Pop!_OS coordonne Mother ; Windows conserve ses modèles existants. Ne pas supprimer de modèles, ni modifier Sonic Lab, ni arrêter le tunnel historique.
- L'agent écoute sur une IP LAN explicite et un port proposé 8766 ; Ollama reste sur 127.0.0.1:11434. Firewall Windows limité à l'IP du coordinateur, règle dédiée et supprimable. Pas de redirection routeur vers Internet.
- Les certificats auto-signés individuels sont vérifiés par empreinte par un canal indépendant. Les clés privées ne quittent jamais leur machine.
- Windows : LocalService doit lire les fichiers de configuration et certificats, sans pouvoir modifier les binaires. Ne pas activer Engine si l'exécutable Ollama est modifiable par un utilisateur non privilégié ou si le magasin des modèles n'est pas accessible avec les droits nécessaires. Première recette avec Ollama existant ; supervision moteur après validation des permissions, processus enfants et absence de doublon.

## Phase A — validation isolée
1. Télécharger les deux artefacts du même workflow réussi ; vérifier les SHA256. Linux : inspecter le deb avec dpkg-deb --info et --contents. Windows : lancer les scripts sans -Apply pour obtenir le plan.
2. Préparer les identités locales dans des répertoires privés ; échanger les certificats publics seulement et vérifier leurs empreintes.
3. Préparer les node.json et le registre de test. Vérifier les noms de modèles et digests contre /api/tags. Pour Windows, omettre Engine lors du premier test.
4. Installer uniquement après validation explicite de l'opérateur. Le service reste désactivé tant que la configuration et ses droits ne sont pas vérifiés. Activer le service et ouvrir la règle firewall dédiée seulement après cette vérification.
5. Scanner le registre depuis Linux. Résultat attendu : node-002 online avec modèles autorisés, puis degraded si Ollama est arrêté, offline si agent inaccessible. Vérifier un certificat non approuvé rejeté.
6. Tester une génération courte et une réponse en streaming. Vérifier annulation et refus des opérations non autorisées. Le test doit utiliser le nouveau transport, non le tunnel.

## Phase B — coordinateur
- Utiliser un worktree de test indépendant sur le commit RC exact. Ne pas écraser le checkout Sonic ni le service actif.
- Préparer SUPERIA_MOTHER_LINK_TARGETS avec les chemins absolus des certificats privés locaux, ID, URL HTTPS, modèle et digest. Conserver la cible locale 11434 ; lorsque Mother Link est configuré, le port 11435 n'est pas utilisé pour les conversations.
- Démarrer une instance de recette sur un port séparé, avec état/mémoire de test et sans outils de mutation. Tester /api/ai/nodes, /api/chat/models et /api/chat. Vérifier que le champ node correspond au nœud distant attendu ; tester le modèle partagé et l'indisponibilité distante avant inférence.
- Vérifier les deux GPU en parallèle sans compter deux transports vers le même GPU. Vérifier Sonic via le contrat musical, sans modifier la livraison gelée.
- Recette Obsidian : endpoint de test, ouverture/fermeture du client, redémarrage du client, accès depuis le portable ; ne pas changer les réglages du coffre en production avant validation.

## Phase C — autonomie
- Windows : tester service SCM, redémarrage, fermeture de Desktop, déconnexion utilisateur, coupure Wi-Fi/reprise, arrêt/reprise Ollama. Vérifier les journaux et l'absence de fenêtres terminal.
- Le démarrage Windows d'Ollama avant connexion n'est PAS acquis : la supervision actuelle est expérimentale. Qualifier sous le compte de service et traiter l'arbre de processus, les droits et la récupération d'un enfant bloqué avant de désactiver le raccourci natif existant.
- L'interface démarre à ouverture de session ; Obsidian retrouve le coordinateur via son endpoint LAN. Pas de modification du plugin ni de lancement forcé d'Obsidian dans RC1.
- Critères de passage : 2 nœuds, TLS réel, modèle vérifié, streaming, annulation, bascule avant inférence, redémarrage, retour arrière, aucun terminal requis. Noter les résultats réels, pas seulement la CI.

## Retour arrière
- Rétablir la configuration précédente du coordinateur (retirer SUPERIA_MOTHER_LINK_TARGETS, conserver catalogue historique), redémarrer uniquement le service Mother concerné après accord opérateur.
- Désactiver le nouveau service agent ; retirer exclusivement la règle firewall Mother Link créée pour la recette.
- Windows : uninstall-windows.ps1 sans -Apply pour le plan, puis validation explicite pour le retrait du service/raccourci identifié. Les fichiers sont conservés pour revue. Ne pas toucher Ollama.lnk ni Mother-GPU-Node.
- Linux : retirer le paquet si souhaité après arrêt du service ; conserver les certificats et configurations privées. Ne pas supprimer le compte s'il existe des dépendances.
- Vérifier le retour au transport historique avant de considérer le rollback réussi.

## Statut
RC1 candidat. Builds et recette physique à confirmer. Ce document est une procédure, pas un résultat de test. Le vrai Setup.exe signé, l'assistant d'appairage graphique, la rotation des certificats, le Resource Manager et la supervision complète Ollama ne sont pas livrés. Ne pas fusionner automatiquement.

## Résultats opérateur — 28 novembre 2026
- Workflow RC1 46138731615 : cinq jobs réussis, distributions Windows/Linux, qualification Go et coordinateur.
- 12:23 : capture physique Windows Control Center, NVIDIA RTX 4060 Ti détectée, VRAM 1225/16380 MiB, charge 0 %, température 50,48 °C, puissance 15,42 W. Service indisponible, Ollama inaccessible.
- 12:25 : après relance manuelle masquée d'Ollama, inventaire réel 10 modèles, aucun résident, VRAM 1181/16380 MiB, charge 0 %, température 51,14 °C, puissance 15,57 W. Service indisponible, coordinateur non vérifié. Interface et inventaire local qualifiés physiquement ; aucune preuve de transport Mother Link ni de démarrage autonome.
- Ollama existant : C:\\Users\\azoth\\AppData\\Local\\Programs\\Ollama\\ollama.exe ; modèles C:\\Users\\azoth\\.ollama\\models. Ne pas activer Engine sous LocalService avant migration/validation des permissions. Première recette réseau avec moteur existant.
- Installation physique Windows : plan réussi après Unblock-File du script téléchargé. Copie des binaires et ACL réussies ; sc.exe create a échoué. Les essais CIM uint32 et uint16 ont été rejetés. Get-CimClass confirme UInt8 pour ServiceType et ErrorControl ; création manuelle CIM avec [byte]16 et [byte]1 réussie (ReturnValue 0). Get-CimInstance confirme MotherLink Stopped, Disabled, NT AUTHORITY\\LocalService, chemin binaire et node.json correctement quotés. Correctif installateur 5e72bcb. Raccourci de démarrage pas encore créé (script interrompu). Service non démarré, appairage et configuration encore absents.
- 12:37 : génération physique de l'identité serveur node-002 sous Windows, SAN prévu 192.168.2.128. Certificat public transféré via SCP et empreinte SHA256 vérifiée sur Linux : 1f43c102bd1aa41f1a5b4f9dc99773e73fbae7ec2d3fe91dc91a42fe0e949b72. Clé privée non transférée.
- 12:40 : téléchargement direct via gh du paquet AMD64 de la CI 46138731615, SHA256SUMS vérifié, apt install réussi. Paquet 0.1.0~rc1, binaire /usr/bin/mother-link, compte système et groupe mother-link créés, unité systemd chargée disabled/inactive. Avertissement _apt non bloquant. Pas de Go installé ni nécessaire. Identité client et configuration réseau restent à réaliser ; aucun démarrage ni inférence Mother Link à ce stade.
- Recette physique : empreinte du certificat client Linux vérifiée sous Windows. Catalogue neuf modèles, node.json sans Engine, règle firewall dédiée TCP 8766 limitée au coordinateur, service SCM démarré manuellement et listener confirmé sur 192.168.2.128:8766. GET /v1/node depuis Pop!_OS avec certificat client et ancre serveur réussit : node-002, windows/amd64, protocol 1, online, active 0, capacity 1, neuf modèles. Première liaison mTLS physique validée ; génération distante non encore démontrée. L'utilisateur constate l'absence du GPU Linux dans Desktop : RC1 ne sonde que le GPU local. Priorité suivante : télémétrie par nœud, agrégation coordinateur et affichage multi-machines, sans exposer Ollama ni copier de clé privée. Linux agent toujours non configuré/inactif selon dernier état connu.

## Incrément cockpit et autonomie (candidat, non déployé)
- GET /v1/gpu sous mTLS : mesures NVIDIA par chemins système fixes, timeout 2 s par sonde, huit GPU maximum, état indisponible explicite. Desktop affiche local et un pair distant, rafraîchit toutes les cinq secondes sans intervention, recharge l'appairage à chaque cycle. Pas encore un registre graphique multi-pairs.
- Desktop possède une identité client distincte dans %LOCALAPPDATA%/MotherLink/identity (identity.crt et identity.key), certificat serveur public peer.crt, peer.json avec nodeId et url HTTPS. Vérification IP, empreinte du certificat serveur, date et TLS 1.3. Ne jamais copier la clé mother-core. Protéger le dossier utilisateur. Le serveur Linux doit avoir une identité serveur distincte et un node.json avec ClientCA pour le client d'inférence autorisé, TelemetryCA pour le seul certificat client Desktop : ce dernier ne peut accéder qu'à /v1/gpu. Firewall Linux limité à Windows. Réserver les IP DHCP. Ne pas démarrer avant configuration et vérification des droits du compte mother-link.
- enable-windows.ps1 (plan par défaut, -Apply explicite après qualification) configure SCM delayed-auto, trois délais de récupération, raccourci Desktop à ouverture de session. Ne modifie ni Ollama ni SSH. Ollama avant ouverture de session reste non qualifié ; conserver son lancement natif et prévoir une recette de démarrage à froid, coupure Wi-Fi et retour du coordinateur.
- Test physique obligatoire : GPU des deux machines, refus de /api/generate avec certificat Desktop, certificat non approuvé rejeté, récupération après coupure, génération distante et streaming, redémarrage sans terminal. Aucun déploiement automatique de cette révision sur RC1 existante ; prévoir paquet versionné et procédure de mise à jour conservant les certificats.
- 12:54 : première inférence physique via HTTPS mTLS direct Linux -> Windows /api/generate, qwen3:8b, done=true, done_reason=stop. Réponse française valide, 18 tokens générés en 0,527581 s (~34,1 tokens/s), chargement 9,3498542 s, total Ollama 10,3668923 s. Ce test ne mesure pas directement l'utilisation GPU ni le streaming. Activation SCM delayed-auto acceptée (ChangeServiceConfig succès). Récupération SCM, raccourci Desktop, redémarrage réel et disponibilité Ollama avant login non encore vérifiés.
