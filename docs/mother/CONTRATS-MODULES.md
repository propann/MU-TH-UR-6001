# Contrats des modules — référence cible du 28 novembre 2026

Ce document complète l'étude globale et prévaut sur les anciennes propositions de fournisseurs d'inférence cloud. Il distingue les contrats cibles des fonctionnalités déjà qualifiées.

| Module | Entrée / sortie | Responsabilité | Interdit ou hors périmètre |
|---|---|---|---|
| Obsidian / Bridge | Panneau natif, HTTP/SSE via /ia/api | Interaction, choix, rendu, navigation | Héberger les poids, administrer les services, envoyer les notes à une IA externe |
| SuperIA / Mother | API privée 3210, entrée LAN filtrée 8765 | Contexte, outils, mémoire, politique, sélection du modèle et du nœud | Réimplémenter Sonic/Quant, fallback IA cloud |
| Mother Link | mTLS, inventaire et inférence Ollama | Transport, authentification, modèle/digest, télémétrie, disponibilité | Lire le coffre, lancer des commandes arbitraires, piloter Quant |
| Sonic Lab | Contrats de partitions, Strudel, audio | Composer, éditer, jouer, sauvegarder les projets musicaux | Modifier les stratégies Quant ou les permissions des agents |
| Quant Core | API métier privée, rapports | Recherche, moteur, console, métriques | Ordres ou contrôle moteur depuis le bridge |
| Az-N8N | Workflows activés explicitement | Automatisation indépendante | Dépendance obligatoire du chat |
| Socle ingénierie | Missions, Git, worktrees, tests | Garde de périmètre, sandbox, audit, sauvegardes | Exécution distante IA et fusion automatique |

## Chemin d'une requête
Obsidian -> SuperIA -> sélection du modèle et du nœud -> Ollama local OU Mother Link -> Ollama distant sur le LAN -> flux de réponse -> SuperIA -> Obsidian. Les appels métier sont effectués par le coordinateur selon ses permissions ; le nœud ne reçoit que le contexte nécessaire à l'inférence. La sélection dynamique par VRAM et charge reste un objectif, pas une garantie actuelle.

## Données et confiance
- Git : code, contrats et documentation sans secrets. Drive : notes et synchronisation des trois fichiers du plugin. SQLite : index, historique et mémoire privés côté serveur.
- Les brouillons documentaires vont dans Inbox avec création exclusive. Pas de remplacement global de .obsidian ni de suppression automatique des anciennes clés.
- Mother Link : identités distinctes pour coordinateur et télémétrie, certificats privés jamais copiés, routes et modèles autorisés, pas de désactivation TLS. La sécurité de cette liaison ne constitue pas une authentification des clients Obsidian : l'entrée LAN historique est filtrée mais sans authentification applicative ; maintenir le réseau de confiance et auditer avant toute extension.
- QuantCore : accès en lecture seule et soumis à MOTHER_QUANT_ENABLED ; l'API métier et les sources publiques web sont distinctes de l'inférence. Ne pas transmettre de données privées au web.
- RSS reste dans rss-dashboard. Piper reste un service local de synthèse vocale.
- Les adaptateurs historiques cloud restent hors usage actif ; conserver les protections indépendantes et données privées jusqu'à migration réversible.

## Évolution du rack
Un module déclare ses capacités, ressources, permissions, délais et contrat de résultat. Mother orchestre, ne fusionne pas les implémentations. Réutiliser le registre et les adaptateurs existants avant d'ajouter un nouveau service. Voir [étude du rack](../../components/super-ia/docs/ARCHITECTURE_RACK_LOGICIEL.md).
