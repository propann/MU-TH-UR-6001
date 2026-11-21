# Obsidian : interface unique, services réduits

## Architecture finale

| Composant | Rôle |
|---|---|
| SuperIA Bridge 1.11.2 | chat, mémoire, historique, voix, suivi du bot |
| Obsidian `rss-dashboard` | collecte et lecture des flux RSS |
| Super IA, un seul processus Node | interface LAN sur 8765 et API privée sur 3210 |
| Ollama sur localhost:11434 | modèles locaux et embeddings |
| Quant Core sur localhost:3000 | API du bot existant, consultée directement en GET |
| Freqtrade | moteur inchangé, aucun ordre créé par cette migration |
| rclone / `azoth-vault.service` | montages Drive existants, conservés sans démontage |

L'adresse du plugin reste `http://192.168.2.132:8765/ia/`, ou
`http://pop-os.local:8765/ia/` après vérification mDNS sur chaque appareil.
L'entrée LAN ne publie que les routes nécessaires au panneau. Les routes de
configuration privée, l'ancien cockpit, `/quant`, le rack et les anciennes API
RSS ne sont plus publiés. `/healthz` renvoie `mode: obsidian`.

Le navigateur ouvert sur `/ia/` reçoit une information de service. L'interface
principale est le panneau natif dans Obsidian. La page web de diagnostic reste
accessible localement sur `http://127.0.0.1:3210/chat`.

## Activité visible — version 1.9

Le panneau affiche la préparation du contexte, la réflexion signalée par le
modèle, les outils et la rédaction, avec le temps écoulé. La réponse arrive
progressivement par HTTP natif et événements SSE. Le bouton « Reconnecter » est
retiré : enregistrer une adresse actualise les panneaux ouverts. « Actualiser les
modèles » recharge uniquement le catalogue.

Dans les réglages du panneau, « Raisonnement du modèle (si compatible) » demande
le mode réflexion à Ollama. Cette option reste désactivée par défaut ; les
préférences existantes sont conservées. L’activité de réflexion est signalée sans
exposer ni enregistrer le raisonnement brut. Tous les modèles ne produisent pas
ces événements. Une interruption est affichée et ne devient pas une réponse
validée ; fermer le panneau annule le flux et la requête au modèle.

Après synchronisation Drive, recharger SuperIA Bridge dans Obsidian et vérifier
la version 1.9.0 dans les réglages avancés. Sur Linux, charger le serveur compilé :

```bash
systemctl --user restart superia-web.service
```

Les tests utilisent des flux simulés, y compris une réponse interrompue et une
annulation. Ils ne remplacent pas un essai réel depuis Obsidian Windows.

## Suppression du système d'entrée

Les pages et routes de connexion, sessions, cookies d'entrée, génération et
vérification des jetons, commande `web token`, options d'authentification et
module `src/web/auth.ts` sont supprimés. Le plugin ne contient plus de formulaire,
de stockage de connexion ni de fonction de restauration vide. Les sorties
compilées de l'ancien module sont également retirées.

L'accès au panneau est sans identifiant sur le réseau local, comme demandé.
Les contrôles d'origine des écritures restent actifs. Les clés de fournisseurs
IA et la sécurité du coffre de clés sont des fonctions distinctes, conservées.
La migration retire les anciens fichiers d'entrée de leurs chemins actifs et les
archive dans une sauvegarde privée de retour arrière, sans lire leur contenu.
Les anciennes entrées du stockage sécurisé des appareils Obsidian ne sont pas
lues ; le plugin n'utilise plus ce stockage.

## Retrait du service RSS

`veille-azoth.service` est arrêté, désactivé, retiré des cibles de démarrage et ses
unités sont archivées localement. Le processus Python et ses collecteurs ne sont
plus nécessaires. Super IA n'appelle plus le rack de ce service. Le bouton RSS,
la fenêtre RSS et la route `/api/watch/articles` sont retirés du bridge ;
`rss-dashboard`, déjà déclaré dans les plugins Obsidian, gère cette fonction.

Le montage du coffre est raccordé au script `connecter-coffre-drive.sh` dans le
composant Super IA. Son service est mis à jour sans être redémarré : les montages
existants restent en place. Le dépôt indépendant de l'ancien composant et ses modifications non commitées
sont archivés intégralement dans la sauvegarde locale, après validation de la
reprise. Les données RSS ne sont pas détruites. Si d'autres worktrees utilisent
ce dépôt, il reste sur place, hors dépendances actives, pour préserver ces travaux.

Le suivi du bot lit uniquement les trois routes fixes de Quant Core : santé,
contrôle et journaux. Le mode simulation vient du booléen du moteur ; un mode
absent reste non confirmé. Les données partielles sont signalées. Aucun démarrage,
arrêt, ordre ou changement de stratégie du bot n'est ajouté.

## Migration sur le poste

```bash
bash /home/azoth/Projets/Azoth-Ultime/scripts/activer-obsidian.sh
```

Le script vérifie systemd, compile et teste Super IA, sauvegarde les unités,
installe les déclarations dans `config/`, libère le port 8765 en arrêtant l'ancien
service, puis redémarre seulement Super IA. Il vérifie les routes Obsidian, les
modèles et le raccordement de suivi du bot. Il ne redémarre ni Ollama, ni Docker,
ni le moteur de trading, ni le montage Drive. Une erreur rétablit automatiquement
les unités précédentes. Un verrou évite deux migrations simultanées.

La commande exacte de retour arrière, avec le dossier de sauvegarde, est affichée
à la fin. Elle rétablit la configuration des services ; elle ne restaure pas une
ancienne version du code applicatif ou du plugin.

Après synchronisation Drive, désactiver/réactiver SuperIA Bridge, puis lancer :

```bash
bash /home/azoth/Projets/Azoth-Ultime/scripts/verifier-connexion-obsidian.sh
```

Ce diagnostic distingue l'entrée LAN, les modèles et les données fraîches du bot.
Le succès de la migration valide les routes ; la disponibilité réelle du moteur
reste à vérifier dans le panneau Trading ou le diagnostic.

## État et vérifications

Le code et les déclarations sont préparés et vérifiés. Les tests HTTP utilisent
un transport en mémoire et ne créent pas de socket système. Les tests de migration
simulent systemd dans un dossier temporaire et vérifient l'installation, le retour
arrière et la restauration après un échec de redémarrage.

Le bus systemd et les connexions locales de la machine sont inaccessibles dans
l'environnement de préparation. Les fichiers de services observés correspondent
à la migration appliquée sur le poste ; le redémarrage pour charger la version
1.9 reste à exécuter sur Linux. Aucun changement de réseau
Starlink ni aucune copie de poids de modèles n'est nécessaire.

Les modèles Windows restent à inventorier séparément ; le chat interroge Ollama
sur Linux. Drive transporte les notes et le plugin, pas les poids des modèles.

## Fichiers et validation de la livraison

- Composant Super IA : `src/web/server.ts`, `obsidian-entry.ts`, `trading.ts`,
  `cli.ts`, `page.ts`, `src/core/help.ts` ; suppression de `src/web/auth.ts` et de
  ses sorties compilées.
- Plugin : `integrations/obsidian/superia-bridge/main.js` et `manifest.json` ;
  styles conservés. Aucun réglage utilisateur du coffre n'est écrasé.
- Montage et diagnostic : `scripts/connecter-coffre-drive.sh` et
  `scripts/diagnostiquer-chat-local.mjs` dans le composant ; l'ancien installateur
  de mémoire redondant est supprimé au profit de la migration unique.
- Déclarations hôte : `config/superia-web.service`, `azoth-vault.service`,
  `superia-local.target`, `azoth.target`, `services.yaml`, `rack.yaml`.
- Exploitation : migration, diagnostics, démarrage, rattachement des sources,
  contrôle du nom local et documentation actualisés dans Azoth-Ultime.

42 tests ciblés du composant et deux scénarios de migration passent, dont une
seconde activation sans erreur et la préservation des travaux non committés.
Compilation TypeScript, syntaxes JavaScript/Bash, parsing YAML et `diff --check`
sont vérifiés. Le vérificateur du terrain retrouve les outils et dépôts actifs,
avec l'API Ollama inaccessible depuis l'environnement de préparation.

## Diagnostic des réponses du 21 novembre 2026

Les fichiers de services observés correspondent à la migration native et l'unité
RSS n'est plus présente. Cela ne prouve pas l'état réel des processus depuis
l'environnement de préparation, dont les connexions HTTP sont bloquées.

Les réglages synchronisés lus sélectionnent `huihui_ai/qwen3.5-abliterated:9b`,
avec contexte documentaire et mémoire activés. Le choix n'est pas remplacé
automatiquement. La qualité de ce modèle ne peut pas être déduite des seuls tests
logiciels ; il faut comparer de vraies générations sur le poste.

Un défaut concret de `list_files` est corrigé : le chemin courant, pourtant valeur
par défaut, était rejeté. Les éléments privés restent masqués et les répertoires
symboliques extérieurs refusés. Les appels d'outils sont également bornés sans
laisser dans l'historique des appels non exécutés ; après cinq tours, la génération
finale n'annonce plus d'outils disponibles.

Après redémarrage de Super IA pour charger ces corrections :

```bash
systemctl --user restart superia-web.service
bash /home/azoth/Projets/Azoth-Ultime/scripts/verifier-reponses-ia.sh
```

Le script utilise deux questions synthétiques, sans contexte de notes, mémoire ou
historique demandé. Il compare le modèle de référence `qwen3:8b` au modèle
sélectionné, directement via Ollama puis via le chat Super IA. Le chemin Super IA
conserve ses outils normaux et les affiche dans le compte rendu. Les résultats
montrent les réponses, durées, éventuels appels d'outils et placement GPU. Aucun
choix du modèle dans Obsidian n'est modifié et aucune réponse de test n'est ajoutée
à une conversation sauvegardée. Le test bref ne mesure pas toute la qualité du
modèle. Les erreurs de connexion interrompent le diagnostic avant génération.

Les correctifs de réponse sont compilés et validés par 31 tests du composant,
dont une régression pour la liste du dossier courant et un scénario de cinq tours
d'outils avec génération finale sans outils annoncés. Les fichiers concernés
sont `src/web/server.ts`, `tests/web.test.mjs`, `tests/knowledge-chat.test.mjs` et
le nouveau diagnostic hôte `scripts/verifier-reponses-ia.sh`. Les préférences du
plugin ne sont pas modifiées. La comparaison des générations réelles reste à
exécuter sur le poste ; la tentative depuis l'environnement de préparation
s'arrête avant toute génération, avec `Operation not permitted`.

## Affichage vocal — version 1.10

Un petit oscilloscope « CANAL VOCAL » reste visible lorsque les réglages sont
repliés. Pendant la lecture Piper, il trace les échantillons du fichier WAV PCM
16 bits à la position de lecture, à 30 images par seconde au maximum. Il n’utilise
ni microphone ni service supplémentaire. La préparation, la lecture et le repos
sont signalés. La voix système affiche un témoin de lecture : son signal audio
n’est pas disponible dans cette interface. Les WAV non pris en charge continuent
à être lus avec un témoin, sans onde inventée.

« Silence », une erreur, la fin de lecture et la fermeture libèrent l’animation
et le tampon WAV. La préférence de réduction des mouvements désactive
l’animation. Le cadre s’adapte aux panneaux bas et conserve le style MU-TH-UR.

Après synchronisation Drive, désactiver puis réactiver SuperIA Bridge ; version
attendue : 1.10.0. Ce changement du plugin ne nécessite pas de redémarrer le
serveur. Validation : 23 tests du bridge, dont le signal PCM réel, l’arrêt et
les mouvements réduits. L’affichage et le son restent à essayer dans Obsidian.

## Terminal lisible et reprise automatique — version 1.11

Les références visuelles fournies sont utilisées pour les cadres cyan et le vert
phosphore. Les textes de conversation restent clairs, en 15 px, sans texture
superposée. La barre principale contient quatre actions et le modèle actif est
visible dans l’en-tête. Le cadre vocal garde les boutons de lecture et le volume
à portée de main. Sur un panneau étroit, les actions passent sur deux colonnes ;
les contenus restent défilables sur un écran bas.

Le bouton Réglages ouvre une fenêtre indépendante avec trois onglets :
Conversation, Voix et Serveur. Les contrôles ne prennent plus la place des
messages. Les onglets se parcourent aussi au clavier ; les préférences et la
catégorie ouverte sont conservées en fermant la fenêtre. La mémoire reste
accessible depuis Conversation et l’adresse depuis Serveur.

La connexion part automatiquement au démarrage. Après un échec, le panneau
réessaie après 2, 5, 10, 20 puis 30 secondes maximum entre essais. Le retour du
réseau déclenche aussi une nouvelle tentative. Le contact du catalogue est
borné à huit secondes ; changer l’adresse ou fermer le panneau annule les
requêtes et temporisations précédentes. Le modèle et l’historique enregistré
sont repris lorsque le serveur revient. Une question interrompue est conservée
pour réessayer, sans répéter automatiquement une écriture déjà envoyée.

Le volume de 0 à 100 % est mémorisé et ajuste immédiatement le lecteur Piper.
Pour la synthèse système, il règle les prochaines lectures ; zéro interrompt la
lecture en cours. Le profil « Voix de bord » abaisse légèrement la hauteur et
pose le débit ; « Naturelle » garde la hauteur normale. Pour Piper, le profil
utilise une vitesse de lecture de 0,92 avec variation de hauteur ; pour la voix
système, le pitch est 0,65. Aucun moteur vocal supplémentaire n’est installé.

Fichiers modifiés : `main.js`, `styles.css`, `manifest.json` du bridge,
installateur de mise à jour, tests du bridge et ces guides. Validation :
28 tests du bridge passent, dont le démarrage tardif du serveur, les tentatives
répétées bornées, le retour du réseau, la reprise d’historique, le volume, les
profils vocaux et les onglets au clavier. Syntaxes JavaScript et `diff --check`
vérifiés. Le rendu réel dans Obsidian et le son restent à confirmer sur le poste ;
le navigateur de prévisualisation n’a pas pu démarrer dans l’environnement.

Après synchronisation Drive, fermer complètement puis rouvrir Obsidian une fois
pour charger SuperIA Bridge **1.11.0**. Les reprises suivantes sont automatiques.
Aucun redémarrage serveur n’est nécessaire pour cette version du plugin.

## Copier et coller — version 1.11.2

Les textes des messages et les champs de saisie autorisent explicitement la
sélection, y compris lorsque le thème Obsidian hérite de `user-select: none`.
Les raccourcis Ctrl/Cmd+A, C, V, X, Z et Y du champ restent natifs et ne
remontent pas aux raccourcis du panneau. Entrée pendant une saisie composée ou
avec Maj n’envoie pas le message.

Aucun bouton Copier ou Coller n’est affiché. La souris et le menu au clic droit
permettent de copier le texte d’un message sans en-tête ni liste des sources.
La commande Coller du menu insère du texte brut à la place de la sélection
dans le champ de message, conserve les retours à la ligne et n’envoie rien.
Le clic droit propose copier, couper, coller et tout sélectionner dans la
saisie ; il permet aussi de copier un texte de réponse ou sa sélection.

L’API du navigateur utilise le presse-papiers de la fenêtre ; un secours
Electron couvre les refus de permissions du navigateur sur le bureau. La
lecture se fait uniquement à la demande de l’utilisateur, sans enregistrement
du presse-papiers ni transfert réseau. Une erreur conserve le champ intact.

Fichiers : bridge `main.js`, `styles.css`, `manifest.json`, installateur et
tests du bridge. Validation : 33 tests passent, dont cinq scénarios de copie,
collage multiligne, sélection, raccourcis, menu contextuel et refus du
presse-papiers. Syntaxes JavaScript et `diff --check` vérifiés. Les événements
et API du presse-papiers sont simulés ; l’intégration réelle au presse-papiers
d’Obsidian reste à confirmer sur le poste.

Après synchronisation Drive, fermer complètement et rouvrir Obsidian pour
charger **1.11.2**. Aucun redémarrage serveur nécessaire.

### Correction de l’interface 1.11.2

Les boutons persistants Copier et Coller et leurs styles sont retirés.
Sélection à la souris, clic droit et raccourcis restent disponibles. Les 33 tests
du bridge passent, avec contrôle de l’absence de ces boutons dans le panneau.
Le fonctionnement réel dans Obsidian reste à confirmer après rechargement.

## Alignement des dépôts — 21 novembre 2026

[ARCHITECTURE.md](ARCHITECTURE.md), [DEPLOIEMENT.md](DEPLOIEMENT.md) et
[INTERFACE.md](INTERFACE.md) décrivent l’état retenu et les preuves disponibles.
Les anciens plans de cockpit sont conservés dans `historique/`. Le registre
indique les références historiques et le worktree actuel avec ses changements
locaux non committés. Les diagnostics ne doivent plus confondre le clone
récupéré avec le worktree exécuté.

Le dossier technique `copilot/` du coffre est exclu de l’index automatique,
y compris ses skills et conversations. Le démarrage du serveur corrigé retire
les extraits déjà indexés, sans modifier les fichiers Drive ni l’historique
du bridge. Cette correction du serveur est compilée et passe 21 tests ciblés.
Elle demande le redémarrage de `superia-web.service` sur le poste.
