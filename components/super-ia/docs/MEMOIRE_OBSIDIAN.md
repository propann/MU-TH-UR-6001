# Super IA dans Obsidian — version 1.11.2

## Interface et accès

SuperIA Bridge est un panneau natif : chat, choix du modèle, mémoire, archives,
sources cliquables, brouillons Inbox, voix et suivi du bot. Les réglages sont
regroupés dans une fenêtre séparée. Les RSS appartiennent au plugin Obsidian `rss-dashboard` ; le bridge ne
contient plus de fenêtre RSS, de collecteur ni de raccordement à l'ancien rack.

Le panneau appelle `/ia/api/...` sur le port LAN 8765, servi par le même processus
Node que l'API privée sur localhost:3210. L'entrée LAN publie une liste précise de
routes. L'administration des fournisseurs et de la machine reste sur l'API privée.
Ollama et Quant Core restent en boucle locale.

Les formulaires de connexion, identifiants d'entrée, sessions, cookies, jetons,
stockage/restauration de mot de passe, pages `/login`, `/session`, `/logout` et le
module web d'authentification sont supprimés. Les contrôles d'origine restent
actifs pour les écritures. Les clés des fournisseurs IA restent chiffrées dans
leur coffre distinct : leur gestion n'est pas un système d'entrée au panneau.

L'adresse du serveur reste configurable. Utiliser `http://pop-os.local:8765/ia/`
uniquement après résolution mDNS vérifiée sur chaque client ; l'IP actuelle reste
une solution de secours. Les réglages se synchronisent par Drive.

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

## Mémoire et recherche

`SUPERIA_HOME/knowledge/knowledge.sqlite` reste privé, hors Drive et Git. Le
répertoire est en 0700 et la base en 0600. Les chemins et citations sont nettoyés ;
la mémoire est distinguée de l'index documentaire. Les propositions de l'IA
attendent validation humaine. Ne jamais enregistrer de secret comme souvenir.

La recherche combine mots et embeddings Ollama locaux. Le modèle d'embeddings
par défaut est `embeddinggemma` et n'apparaît pas dans la liste des modèles de
conversation. La recherche lexicale assure un repli lorsque les vecteurs ne sont
pas disponibles. Le contexte documentaire et la mémoire ne sont pas envoyés à
Mistral, y compris si le client tente de les demander pour ce fournisseur.

Drive `SuperIA-Vault` reste la source documentaire officielle. Le montage complet
sert à la lecture et aux modifications utilisateur ; le montage séparé
`SuperIA-Inbox` limite les écritures IA aux brouillons inédits. Les sources consultées
sont citées. La création exclusive évite d'écraser une note. Une source absente
ouverte depuis le panneau ne crée pas de fichier.

Le script `scripts/connecter-coffre-drive.sh` gère les deux montages rclone avec
cache VFS, sans dépendre du service RSS. Les identifiants de dossiers et credentials
rclone restent hors Git. Il refuse de monter par-dessus un répertoire non vide.

## Historique et sauvegardes

Les conversations sont conservées sur le serveur dans SQLite, avec un plafond de
100 fils et 200 messages par fil. Les tours terminés sont enregistrés avant la
réponse HTTP, avec révision et verrou de conversation pour éviter les écrasements
entre clients. Une requête échouée ne valide pas un faux tour. Le fournisseur
distant n'utilise pas cet historique privé.

Archives permet de reprendre une conversation et ses sources. La suppression
requiert une confirmation explicite. Les sauvegardes du composant prennent un
snapshot cohérent de `knowledge.sqlite` et vérifient l'intégrité lors de la
restauration. Les anciennes empreintes de manifestes restent prises en charge.

## Voix

Piper est installé hors Git dans `~/.superia/tts`, avec SIWIS français. Le worker
Python reçoit le texte sur stdin et renvoie le WAV sur stdout, sans fichier audio
persistant ni journal du texte. Le pont Node borne durée, taille et concurrence.
Le son est joué sur le client. La lecture automatique est optionnelle ; Silence
annule également une lecture dont la préparation n'est pas terminée.

Les voix françaises locales de l'appareil peuvent servir d'alternative explicite.
Aucune substitution vers une voix distante n'est automatique. Il n'est pas
nécessaire de réinstaller Piper pour ce nettoyage.

## Suivi trading

`src/web/trading.ts` lit directement la santé, le contrôle et les journaux Quant
Core via une URL opérateur en boucle locale, sans suivre les redirections. Les
appels sont des GET, bornés en durée et en taille. Le panneau affiche uniquement
l'état, les positions agrégées, la stratégie et les résultats communiqués ; le
mode simulation vient du booléen moteur. Un mode absent reste non confirmé.

Le bouton Actualiser et la lecture des journaux fonctionnent à la demande, sans
scrutation du panneau fermé. Aucun ordre ni commande de démarrage/arrêt n'est
ajouté. Le moteur Freqtrade et ses réglages restent inchangés.

## Exploitation et vérifications

Le [guide hôte](../../../../Projets/Azoth-Ultime/docs/OBSIDIAN.md) contient les
unités, la migration qui arrête l'ancien service RSS et le retour arrière. Le
montage Drive et le bot ne sont pas redémarrés. Le redémarrage de Super IA sur le
poste est nécessaire après compilation ; le bus systemd n'est pas accessible
dans l'environnement de préparation.

```bash
node node_modules/typescript/bin/tsc -p tsconfig.json
node --test tests/web.test.mjs tests/knowledge-chat.test.mjs tests/obsidian-bridge.test.mjs tests/obsidian-entry.test.mjs tests/trading.test.mjs
```

Les tests HTTP utilisent un transport en mémoire, y compris les flux progressifs.
Ils vérifient l'absence des anciennes routes et fichiers de jeton, le filtrage des
routes LAN, les protections d'origine et le raccordement Quant Core sans Veille.
Le contrôle réel depuis Linux/Windows reste distinct de ces tests.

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

## Alignement du dépôt et exclusion Copilot — 21 novembre 2026

Le bridge ne dépend pas de Copilot. L’ancien dossier `copilot/` du coffre
contenait des skills, prompts et conversations que l’index lisait comme des
notes. Une réponse enregistrée a ainsi conseillé Copilot Vault QA et décrit
l’ancienne architecture. La recherche automatique exclut désormais ces chemins ;
le serveur purge leurs anciens extraits au démarrage corrigé. Aucun fichier
Drive, souvenir ou historique utilisateur n’est supprimé. Les consignes système
précisent le rôle actuel du bridge, de rss-dashboard et du suivi Quant Core.

Validation de cette correction : compilation TypeScript et 21 tests du serveur
passent, dont deux régressions sur les archives Copilot et une assertion du
contexte système envoyé au modèle. [STATUS.md](STATUS.md) distingue les preuves
actuelles des anciens résultats du socle Pi. Le dépôt d’infrastructure porte
les procédures et conserve les anciens plans dans `docs/historique/`.

Chargement sur le poste : `systemctl --user restart superia-web.service`.
Le nettoyage concerne l’index dérivé ; les notes sources restent préservées.
