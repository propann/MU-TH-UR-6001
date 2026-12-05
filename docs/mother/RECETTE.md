# Recette de non-régression

Référence 72ae8d7, retour utilisateur global positif le 27/11/2026. Les cases ci-dessous sont à cocher avec preuve lors de la prochaine livraison ; aucune n'est déclarée réussie sur la seule présence de tests.

| Test | Action | Critère |
|---|---|---|
| Compilation | npm run build dans components/super-ia | zéro erreur |
| Maintenance | muthur check | suites réussies, skips justifiés |
| UI | ouvrir bridge 1.15.0 sur chaque poste | connexion, modèle et saisie utilisables |
| Salutation | « tu vie » dans une ancienne conversation trading, réflexion décochée | réponse présence, 0 source, 0 outil, quick |
| Recherche | question précise sur une note connue, contexte actif | sources exactes, faits cohérents |
| Mémoire désactivée | question ordinaire, notes et mémoire décochées | absence d'injection et outils correspondants |
| Réflexion | activer explicitement et poser une question complexe | réponse finale sans balises parasites |
| Modèle incompatible | modèle personnalisé, demander un outil | repli unique et avertissement, aucun résultat simulé |
| Outil compatible | calcul simple puis diagnostic | appel constaté, résultat réel |
| Markdown | gras, listes, code, chaîne HTML | rendu lisible, aucun HTML exécuté |
| Historique | rouvrir conversation depuis second poste | conservation, pas de double envoi |
| Flux interrompu | simuler coupure contrôlée | erreur visible, question récupérable |
| Inbox | enregistrer brouillon et retenter même nom | nouveau fichier, pas d'écrasement |
| AI Lab | lire nodes/metrics | état réel, pas de Windows fictivement en ligne |
| GPU | benchmark modèle installé | mesures et PROCESSOR conservés |
| Sonic | composition isolée | format attendu, aucun outil |
| Quant | lecture status | dry-run inchangé, aucun ordre |

Fichiers de tests : chat-policy, mother-router, mother-identity, mother-metrics, chat-node-pool-gpu, ollama-stream, obsidian-bridge, quant-tools, knowledge-chat, knowledge-store, markdown-index, sonic-bridge-v2. Les tests de maintenance ne couvrent pas nécessairement tous ces fichiers ; exécuter npm test pour la suite complète si l'environnement le permet, noter les échecs préexistants au lieu de les masquer.

## Fiche de preuve à conserver hors données sensibles

Date, commit, version plugin, OS, GPU et modèle exact, commande, code retour, nombre de tests réussis/échoués/ignorés, durée de génération, profil, sources/outils comptés, observations UI. Ne pas publier de conversation personnelle, de clé ni de contenu de notes. Joindre les preuves à la décision de livraison.
