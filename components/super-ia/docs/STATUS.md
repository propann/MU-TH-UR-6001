# État courant — poste Obsidian

Contrôle des sources : **21 novembre 2026**. Branche : `feat/obsidian-memory`.
Le socle CLI conserve sa version de paquet 0.20.0 ; le plugin Obsidian est en
**1.11.2**. Les deux numéros désignent des livrables différents.

## Fonctionnement retenu

- Interface native SuperIA Bridge : chat progressif, étapes visibles, mémoire,
  historique, sources, nouveaux brouillons Inbox, voix et suivi Trading.
- Un processus Node, API privée 127.0.0.1:3210 et liste de routes LAN sur 8765.
- Aucun système d’entrée par identifiant, mot de passe, cookie ou jeton.
- Ollama local pour chat et embeddings ; aucun poids synchronisé par Drive.
- Notes et plugin synchronisés via Drive ; secrets, index et historique hors Git.
- Piper ou voix locale de l’appareil, volume mémorisé et profil de bord.
- RSS gérés par rss-dashboard ; service Veille et anciennes routes RSS retirés.
- Quant Core consulté directement par son API privée ; aucun ordre ni contrôle
  du moteur depuis le bridge. Freqtrade reste en dry-run.
- Copilot n’est pas une dépendance. Ses anciens prompts, conversations et skills
  sont exclus de l’index automatique. Les extraits déjà indexés sont retirés au
  démarrage corrigé, sans supprimer de document ni de conversation utilisateur.

## État de livraison et preuves

Les fichiers de travail comportent des modifications non commitées et des
nouveaux fichiers non suivis. HEAD observé : `67e72c6`. Les commits historiques
épinglés par l’infrastructure ne décrivent pas toutes les corrections locales.
Le plugin 1.11.2 a été publié et relu sur Drive, puis comparé à son miroir Linux.

La compilation TypeScript et 21 tests ciblés du serveur passent : 10 pour le
stockage documentaire et sa migration, un scénario complet mémoire/chat/Inbox,
10 pour le serveur web. Les 33 tests du bridge couvrent notamment le retour du
réseau, l’historique, le volume, les réglages et le presse-papiers. Les transports
HTTP et les événements du bureau sont simulés ; aucun ordre de trading n’est créé.

Le client Windows a confirmé la santé HTTP et quatre modèles disponibles.
Le rendu réel, le son, le presse-papiers et la qualité des générations restent
à confirmer dans Obsidian. Le bus systemd et les sockets du poste ne sont pas
accessibles depuis l’environnement de préparation : charger le serveur compilé
nécessite un redémarrage de `superia-web.service` sur le poste.

## Documentation et périmètres

[MEMOIRE_OBSIDIAN.md](MEMOIRE_OBSIDIAN.md) est le guide fonctionnel actuel ;
[WEB.md](WEB.md) décrit les routes. Le dépôt d’infrastructure Azoth-Ultime porte
les unités systemd et les décisions d’exploitation. Ses sources de composants
restent dans leurs dépôts respectifs.

Le [bilan historique v0.20](historique/STATUS-0.20.md) conserve les résultats
CI, Pi et agents de cette étape. Ces résultats ne sont pas une validation du
poste Linux actuel. Les agents CLI, budgets, sauvegardes et projets de rack/MCP
restent disponibles ou en étude, sans activation automatique.

## Audit complet du 21 novembre

Les 52 fichiers de tests ont été exécutés séparément : **173 tests, 165 réussis,
8 en échec**. Le sous-ensemble index/chat, bridge, entrée LAN, streaming, voix,
suivi trading et serveur totalise 69 réussites sans échec. Les échecs touchent
connections (3), connections-cli (1), machines (1), process-runner (1),
readiness (1), toolchain-install (1). Ils restent à corriger ou à isoler ; la
livraison complète n’est pas déclarée validée.

Une vraie synthèse Piper sur CPU réussit en 0,8 seconde : WAV mono 16 bits,
22 050 Hz, 1,56 seconde de son. L’inférence Ollama et les services de l’hôte
ne sont pas joignables depuis l’environnement d’audit. L’index lu conserve
49 extraits Copilot et 512 vecteurs sur 1 201 extraits ; le chargement réel du
serveur corrigé reste à vérifier. L’audit et le plan d’évolution détaillés sont
tenus dans les documents du dépôt d’infrastructure Azoth-Ultime.

## Confirmation par le terminal réel à 13:05 UTC

Le rapport hôte reçu après l’audit confirme le service actif, les API locales
et LAN répondant HTTP 200 et les ports privés liés à localhost. L’index est
maintenant à 95 notes, 1 152 extraits, 463 vecteurs et **zéro extrait Copilot**.
Piper est disponible ; le suivi réel confirme RUNNING en dry-run, readOnly=true,
sans données périmées ou dégradées. Une sauvegarde SQLite séparée et sa
restauration isolée réussissent. Les anciennes incertitudes de l’audit ne
doivent pas être reprises comme état courant sur ces points.

Le nom pop-os.local pointe cependant vers 172.17.0.1 dans le contrôle reçu :
conserver l’adresse LAN connue en attendant la validation client de la résolution.
La suite complète a été relancée pour la passation Windows, avec le même
résultat 165/173 et huit échecs non corrigés. Aucun push ou fusion effectué.
