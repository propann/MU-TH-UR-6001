# Mother Link — agent réseau local (prototype L0)

Ne pas installer en production à ce stade. Le transport existant reste actif. La branche est autonome et ne modifie aucun fichier du serveur Mother.

## Compilation
Depuis ce dossier, avec Go 1.23 ou ultérieur :
- Linux : go build -o mother-link .
- Windows : go build -o mother-link.exe .
- Tests : go test -race ./... ; go vet ./...

Le workflow Mother Link compile Linux amd64, Linux arm64 et Windows amd64. La compilation Windows ne vaut pas preuve de démarrage en tant que service Windows.

## Configuration privée (exemple fictif, ne pas versionner)
```json
{
  "Listen": "192.168.2.128:8766",
  "Cert": "/chemin/prive/node.crt",
  "Key": "/chemin/prive/node.key",
  "ClientCA": "/chemin/prive/coordinator-client-ca.crt",
  "Models": {
    "qwen3:8b": "500a1f067a9f782620b40bee6f7b0c89e17ae61f686b92c24933e4ca4b2b8b41"
  }
}
```
Le certificat serveur doit correspondre au nom DNS ou IP utilisée par le coordinateur (SAN) ; le certificat client doit être délivré par la CA client dédiée au coordinateur, et avoir l'usage clientAuth. Le coordinateur vérifie le certificat serveur, jamais de désactivation TLS. Le port 8766 est une proposition, non ouvert par ce prototype. Réservation DHCP ou DNS local stable nécessaire ; firewall limité au coordinateur. Sur Windows utiliser des chemins absolus JSON correctement échappés.

Le binaire accepte uniquement -config suivi du chemin local. L'agent ne démarre pas Ollama lui-même ; l'endpoint de santé vérifie réellement son API locale.

## Limites avant recette
- Tests actuels : transport simulé, refus des routes et modèles, filtrage de l'inventaire, lease d'inférence. Ajouter handshake TLS réel, annulation et streaming de bout en bout, bornes de paramètres d'inférence et de réponses, journalisation et rotation des certificats.
- Les hôtes de service Windows natif (option -service) et Linux systemd sont maintenant implémentés sur la branche L1, mais leur installation et la recette physique restent à faire. Le démarrage indépendant d'Ollama, installateur et désinstallation restent à qualifier.
- Registre multi-nœuds et intégration au pool Mother restent L2/L3. Aucun changement de port dans le service actuel.
- Un agent autorisé peut utiliser les modèles autorisés, pas les fichiers du poste. La sécurité repose aussi sur l'administration locale d'Ollama et du système. Ne pas partager les clés.
- Le catalogue digest vérifie l'inventaire avant l'appel ; ne pas modifier simultanément le catalogue de modèles Ollama pendant les inférences.

## L1 — Intégrations natives (candidat, non déployé)

- Linux : platform_unix.go gère SIGTERM/SIGINT ; deploy/mother-link.service propose un compte système dédié, accès en lecture aux certificats/configuration, redémarrage sur échec. Le compte et les fichiers doivent être préparés par un futur installateur réversible ; ne pas activer l'unité en l'état.
- Windows : platform_windows.go gère le SCM avec l'option -service et le nom MotherLink. L'état Running est annoncé après chargement du certificat et ouverture du listener ; arrêt/arrêt système annulent les requêtes. Le service reste distinct du programme graphique. Compilation croisée et compilation Windows prévues dans la CI ; tests réels SCM, droits et journal système à ajouter.
- Desktop : desktop/MotherLink.Desktop.csproj, WinForms .NET 8, icône de notification, actualisation de l'état SCM et d'Ollama local, une instance par session. Quitter ferme seulement l'interface. L'interface ne lance pas de commande issue d'une requête réseau. Aucune appairage, télémétrie GPU ou preuve de disponibilité du coordinateur dans cette version ; les deux indicateurs ne sont pas un test de bout en bout.
- Important : Ollama Windows démarre actuellement via Ollama.lnk à ouverture de session. Le service Mother Link peut tourner avant connexion mais ne dispose pas encore du moteur avant connexion. Une éventuelle installation Ollama en service doit conserver les modèles, permissions et GPU, et éviter les deux instances concurrentes. Ne pas désactiver le démarrage existant avant recette.
- Le port 8766 reste fermé en production ; aucun certificat réel ni service installé. Le relais SSH reste transitoire.

La compilation du compagnon graphique se fait sur Windows : dotnet build desktop/MotherLink.Desktop.csproj --configuration Release. Une distribution autonome avec installateur, démarrage de l'interface à ouverture de session et désinstallation propre est un prochain jalon. Ne pas télécharger ou installer de binaire non qualifié.

## L1.1 — Supervision Ollama Windows (décision opérateur)
Mother Link Desktop devient le point de contrôle unique : état du service, moteur Ollama, connexion Mother, modèles, GPU/VRAM, démarrage automatique, mode pause/drain et redémarrage contrôlé. Interface industrielle sombre. Le service SCM doit superviser Ollama indépendamment de la session graphique ; le Desktop reste un client, jamais le propriétaire du processus moteur. Utiliser un chemin absolu approuvé vers ollama.exe, compte et OLLAMA_MODELS explicitement configurés, OLLAMA_HOST=127.0.0.1:11434. Vérifier le moteur existant avant lancement ; ne jamais tuer un processus non lancé par le superviseur. Pas de double instance. Reprise avec backoff borné et état dégradé ; ne pas redémarrer pendant une inférence active sauf arrêt explicite. API de contrôle locale authentifiée avec ACL Windows, pas de commandes d'administration sur le LAN. Migration du démarrage Ollama.lnk uniquement après vérification des droits sur les modèles, GPU et recette sans session. Prévoir retour arrière restaurant le mode de démarrage précédent. Aucun changement de production. Ces fonctionnalités restent à implémenter ; les indicateurs actuels du Desktop sont seulement des sondes.

### Superviseur Windows — premier candidat opt-in
Le champ JSON facultatif Engine contient Executable (chemin absolu vers ollama.exe) et ModelsDir (répertoire existant des poids). Il est refusé sous Linux, où Ollama reste administré séparément par systemd. En son absence aucun lancement de moteur. Les chemins doivent être accessibles au compte du service et protégés contre l'écriture non privilégiée. Le moteur lancé reçoit OLLAMA_HOST=127.0.0.1:11434, OLLAMA_MODELS explicite et OLLAMA_NO_CLOUD=1. La politique de non-cloud doit encore être vérifiée avec la version Ollama réelle. Le superviseur ne lance que si la connexion TCP est explicitement refusée ; un port occupé, sain ou non, n'est jamais repris de force. Relance après sortie du processus avec délai 5–60 secondes. Arrêt du service annule le processus direct qu'il a lancé, mais la gestion de l'arbre de processus Windows (Job Object), la surveillance d'un enfant bloqué, le drain avant arrêt, la journalisation persistante et l'API de contrôle locale restent à réaliser. Ne pas activer Engine en production avant ces tests et la migration explicite du démarrage existant. Aucun changement de compte, de modèles ni de tâche Windows existante.

### Control Center Windows — candidat lecture seule
Double-clic sur l'icône ou menu Ouvrir Control Center : fenêtre WinForms sombre, inventaire local via /api/tags et /api/ps, taille des modèles et VRAM résidente, télémétrie NVIDIA via nvidia-smi aux emplacements système explicites (nom, VRAM, charge, température, puissance). Actualisation 5 s, sondes bornées, aucune commande de contrôle moteur ni mutation du catalogue. Le statut SCM est distinct de la disponibilité Ollama ; la disponibilité coordinateur est explicitement non vérifiée. Fermeture de la fenêtre sans arrêt du service. Compilation, affichage réel, télémétrie NVIDIA sur le poste, contrôle local authentifié et installateurs restent à qualifier. Les mesures ne sont pas encore transmises au coordinateur.

### L2 — registre et protocole v1 (candidat)
Ajouter NodeID stable et unique à la configuration de chaque agent, par exemple node-002. GET /v1/node est protégé par mTLS ; expose version, identité, OS, architecture, CPU logique, inventaire autorisé, capacité et activité Mother Link. Un moteur indisponible donne degraded, un agent inaccessible ou non authentifié offline côté client. Le registre Go accepte une configuration opérateur explicite jusqu'à 32 nœuds, quatre sondes parallèles, TLS 1.3 avec CA serveur et certificat client, vérification du nom TLS et de l'identité déclarée, sans redirections ni réutilisation d'état périmé. Aucun enrôlement automatique. Le registre est une bibliothèque interne non encore raccordée à la CLI, au coordinateur TypeScript ni au Desktop. La télémétrie GPU/RAM distante, l'appairage, les tests TLS réels et l'installation restent ouverts. Les états busy/active ne mesurent que les inférences admises par cet agent et non les autres clients Ollama. CI précédente Control Center #35 réussie (46136579361) ; CI de ce nouveau code à vérifier. Aucun déploiement.

### Appairage explicite — candidat L2
Le sous-programme `identity -id ID -role server -host IP -out NOUVEAU_REPERTOIRE` génère localement un certificat serveur ECDSA P-256 auto-signé, avec SAN IP, usage serveur et validité d'un an. Le coordinateur génère son identité avec `identity -id mother-core -role client -out NOUVEAU_REPERTOIRE`. Les répertoires ne sont jamais écrasés ; sous Windows le parent doit déjà être protégé par des ACL adaptées. Le certificat public et son empreinte SHA-256 sont échangés et comparés par un canal indépendant de confiance. Ne jamais transférer identity.key ni le mettre dans Git, Drive ou Obsidian. Cette variante utilise des certificats individuels explicitement approuvés comme ancres de confiance plutôt qu'une CA centrale ; la rotation nécessite une nouvelle approbation. Aucun service d'enrôlement automatique.
Le fichier node.json de l'agent référence son propre certificat et sa clé, et ClientCA référence le certificat public client du coordinateur approuvé. Le registre local JSON du coordinateur est un tableau d'objets ID, URL (https://IP:port), ServerCA (certificat public du nœud), ClientCert et ClientKey (identité locale du coordinateur). L'opérateur vérifie les empreintes avant d'ajouter les chemins. `mother-link scan -registry CHEMIN` fournit un instantané JSON ; code retour non nul si un nœud est hors ligne ou dégradé. Aucun secret affiché. Le pare-feu, les ACL et l'installation ne sont pas modifiés par ces commandes. Les tests ajoutés utilisent un véritable handshake TLS de boucle locale, refus d'identités non approuvées et d'écrasement. CI et recette sur les machines réelles restent à confirmer. L'assistant graphique d'appairage, la rotation sans interruption et le raccordement à Mother Core restent à développer. Ne pas activer en production.

## Distribution L4 — candidat
Linux : bash deploy/build-deb.sh construit un paquet Debian local avec binaire, unité systemd et compte dédié. L'installation ne démarre pas le service ; préparer /etc/mother-link/node.json et les certificats avec accès au compte dédié avant activation explicite. Windows : deploy/build-windows.ps1 produit dist/windows-x64 (binaire Go, publication WinForms autonome, scripts d'installation et retrait, inventaire SHA256). Les scripts sans -Apply ne font qu'afficher le plan. L'installation explicite en administrateur refuse d'écraser une installation existante, prépare les ACL, enregistre le service désactivé LocalService, et installe le raccourci de démarrage de l'interface à ouverture de session. Le retrait désenregistre le service et le raccourci identifiés, conserve les fichiers pour revue. Ne pas exécuter -Apply avant validation des scripts et des chemins. Le compte LocalService ne doit pas exécuter un ollama.exe modifiable par un utilisateur non privilégié ; une installation approuvée et protégée d'Ollama et les permissions du magasin de modèles doivent être validées avant d'activer Engine. Aucun changement de pare-feu, tunnel SSH, démarrage Ollama existant ou modèles. Le paquet Windows est encore un dossier de distribution avec scripts, pas un Setup.exe signé. La CI construit les deux distributions et exécute les plans Windows sans mutation ; installation, retrait et activation sur VM/poste réel non validés.

## Démarrage avec Obsidian — décision opérateur
Le service de calcul doit démarrer indépendamment d'Obsidian, au démarrage système après appairage et activation. L'interface Windows démarre à ouverture de session et reste disponible dans la zone de notification. Obsidian doit retrouver Mother via son endpoint LAN existant, afficher la disponibilité des nœuds, réessayer les sondes de santé après démarrage et ne jamais lancer ou arrêter le daemon lui-même. Pas de modification du plugin ni de démarrage automatique d'Obsidian à ce stade. Le coordinateur doit être démarré également. Recette : démarrage sans terminal, ouverture et fermeture Obsidian, ouverture depuis le portable, reboot Windows et perte réseau, deux nœuds actifs, restauration du transport SSH par configuration si besoin.

CI intégration #57 (46137429380) success. CI Sonic Lab 46137429413 failure au démarrage Chrome dans browser-audio.mjs (timeout DevTools), cause racine non établie ; test conservé intact, pas de fusion avant qualification. Nouvelle CI packaging à confirmer.
