# Étude globale — MU-TH-UR-6001 — 28 novembre 2026

## Décision de produit
Obsidian + SuperIA Bridge est la finalité utilisateur et le cockpit quotidien. Mother est l'assistant généraliste. Mother Link est uniquement la couche de transport et de supervision des moteurs IA locaux, non un remplacement de SuperIA ou des autres modules. Aucune inférence externe payante ou gratuite dans l'architecture cible. La recherche de sources publiques et les API métier ne sont pas assimilées à un fournisseur d'inférence.

## Cartographie et frontières
- Obsidian : panneau natif, chat, historique, mémoire, sources, Inbox, voix, accès aux ateliers. RSS appartient à rss-dashboard.
- SuperIA / Mother : serveur Node, contexte, politique, routage de modèles, outils, RAG, SQLite, Piper. API privée 3210 et entrée LAN filtrée 8765. Conserver les préférences et données.
- Mother Link : agents Go, mTLS, inventaires vérifiés, inférence et télémétrie ; compagnon Windows. Aucun accès aux notes, aucune commande financière. Le pool SuperIA choisit les nœuds. Pas de mutualisation de poids/VRAM pour une inférence unique.
- Sonic Lab : atelier Strudel indépendant, partitions, audio, corpus, qualification ; s'intègre au bridge sans dépendre de QuantCore.
- Quant Core : Freqtrade, recherche, backtests, Hyperopt, stratégies et console indépendante ; lecture seule depuis Mother, dry-run conservé.
- Az-N8N : automatisation facultative, pas une dépendance du chat.
- Socle historique SuperIA : Git/worktrees, tâches, DAG, runners, Gitleaks, Bubblewrap, garde de périmètre, sauvegardes, sécurité et benchmarks à préserver. Retirer les fournisseurs externes de la surface active sans supprimer ces capacités.
- Git versionne le logiciel ; Drive synchronise le coffre ; SQLite conserve historique/mémoire/index ; secrets et poids hors Git.

## Branches observées
Comparaisons à develop 22eb2d4 : feat/sonic-lab-finition +81/0 ; fix/quant-research-ci +2/0 (workflows Quant et requirements-research) ; ci/mother-ai-lab +1/0 (workflow). feat/mother-link contient ses propres modifications de transport, tests et docs. Ne pas substituer une branche à une autre ni déployer un ancien plugin par écrasement. Intégration future dédiée après qualification, pas de fusion automatique.

## Preuves et limites
Mother Link : deux nœuds réels, streaming concurrent, basculement avant inférence, redécouverte, isolation QuantCore testée. Redémarrage physique, RC4 graphique et intégration de production ouverts. Suite comparative develop 244/256 et Mother Link 246/258, douze noms d'échecs identiques avant corrections ; corrections de tests en cours et non requalifiées.
Sonic : roadmap V2 rapporte 500 recettes, 98 tests réussis au gel V4, mais recette physique 0/10 confirmée dans l'audit cité. Ne pas déclarer clôturé. Quant : moteur et recherche séparés, corrections CI non qualifiées dans cette étude. Az-N8N : documentation de stack, pas de preuve de déploiement actif ici.
Audit documentaire et comparaison de branches, pas un audit exhaustif de tous les fichiers ni une nouvelle exécution des services.

## Ordre de livraison
1. Terminer le périmètre Mother Link : tests, sécurité, boot, inventaire et transport.
2. Consolider la politique d'inférence exclusivement locale dans SuperIA, conserver les outils indépendants, tester les refus cloud et préserver les anciennes données privées.
3. Préparer une branche d'intégration dédiée, comparer les modifications du bridge, préserver Sonic et Quant, qualifier les branches séparément puis les interfaces.
4. Recette réelle Obsidian Linux/Windows : chat, modèles, contexte, mémoire, historique, Inbox, voix, audio Sonic, consultation Quant, panne/reconnexion.
5. Livraison réversible avec sauvegardes, ports inchangés, pas de reconstruction globale des conteneurs ni changement de stratégie.

## Sources internes
README.md, AGENTS.md, config/provenance-sources.json, docs/mother/{README,DECISIONS}.md, obsidian/README.md, components/super-ia/docs/{PROJECT_VISION,ARCHITECTURE,ROADMAP,STATUS,MEMOIRE_OBSIDIAN,ARCHITECTURE_RACK_LOGICIEL}.md, components/mother-link/README.md et deploy/RECETTE-RC4.md, components/freqtrade/README.md, components/Az-N8N/README.md, Sonic Lab ROADMAP_V2 sur sa branche.
