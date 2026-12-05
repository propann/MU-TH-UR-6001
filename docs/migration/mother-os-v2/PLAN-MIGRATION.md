# Plan de migration — Mother OS V2
Date : 2026-11-30. Plan proposé, non autorisation de déploiement.
Voir [étude profonde](ETUDE-PROFONDE-MIGRATION.md) et [architecture cible](ARCHITECTURE-CIBLE.md).

## Règles d'exécution
Un lot = branche/worktree, périmètre, tests, preuves SHA/date/machine, review humaine, rollback. Aucun merge automatique, aucune mutation moteur financier ni secret versionné. Priorités P0 sécurité/CI, P1 convergence/portabilité, P2 UX et enrichissement. Pas de calendrier artificiel : sortie par critères mesurables.

## L0 — Reproductibilité et qualification du socle (P0)
- [ ] Inventorier HEAD effectif et worktrees sur chaque machine ; sauvegarder diff local sans secrets ; identifier versions de production.
- [ ] Récupérer logs des runs 46300345542, 46300310726, 46298785382 ; distinguer infrastructure, compilation et assertions. Si inaccessible, relancer après autorisation de budget ou exécuter localement.
- [ ] Sur clone isolé de RC5, enregistrer versions Node, Go, Python, Docker et manifests. Rejouer les workflows avec données fictives.
- [ ] Construire matrice baseline : Mother, Link, Sonic, Quant, migration, sécurité. Aucun échec non expliqué ; aucune régression ; échecs historiques listés et isolés, jamais ignorés silencieusement.
- [ ] Inventorier sauvegardes et tester restauration hors production.
Sortie : baseline signée par opérateur, rapport de tests, candidats immuables. Retour arrière : jeter worktree isolé après sauvegarde des modifications utiles.

## L1 — Convergence Git (P1, dépend L0)
Base candidate RC5 6cda37e47bd8e772585f82f9036ea7871b8bcff5 ; Quant V2 est déjà ancêtre. Branche architecture/mother-os-v2 contient uniquement les documents ajoutés sur cette base.
- [ ] Comparer Sonic +81 et Tool Guard +7 depuis merge-base develop ; git range-diff/log --cherry-pick, inspecter fichiers communs du bridge, server.ts, politiques et workflows.
- [ ] Vérifier commit propre à main et fonctions RAG ; comparer RC4 et autres branches pour patches manquants.
- [ ] Intégrer d'abord protections Tool Guard si non équivalentes, puis Sonic Native V4 par lot de fichiers cohérent ; préserver corpus, licences, tests et chemins de projet. Ne pas écraser le bridge hybride.
- [ ] Exécuter tests ciblés et globaux après chaque intégration ; PR séparées.
Sortie : aucun module perdu, liste des commits intégrés/écartés avec raison et preuve. Retour : revert des commits du lot, pas de force push.

## L2 — Façade sécurisée et contrats (P0, dépend L1)
- [ ] ADR approuvé remplaçant la finalité Obsidian du 28/11 ; conserver local-only, permissions et dry-run.
- [ ] Cartographier chaque route HTTP existante : méthode, lecture/écriture, auth, données, limites, consommateur et compatibilité.
- [ ] Créer gateway en bac à sable, auth mono-utilisateur, sessions, CSRF, limites, journal et séparation public/privé ; pas d'Internet à ce stade.
- [ ] Extraire routes chat, mémoire, outils et système de server.ts par petites PR ; interfaces Storage/EmbeddingProvider, registry et adapters ; contrats JSON/SSE versionnés.
- [ ] Tests : anonyme refusé, cookie révoqué, CSRF refusé, SSRF, injection document, annulation et absence de sortie sensible ; accès direct aux ports privés bloqué.
Sortie : même comportement du bridge et nouveau client authentifié sur réseau de test. Retour : route historique locale et service précédent, jamais réexposition publique.

## L3 — Cockpit autonome (P1, dépend L2)
- [ ] Spike réemploi chat-page/page et console Quant vs framework Vue/Nuxt ou React ; choisir selon build, maintenance et réemploi, pas selon effet de mode.
- [ ] MVP : navigation, chat SSE/STOP, choix modèles, historique, notes/Inbox, recherche, état des nœuds, voix.
- [ ] Responsive Linux/Windows/mobile ; PWA sans cache de secrets ou conversations par défaut. Test clavier et accessibilité.
- [ ] Obsidian reste actif comme client de compatibilité ; aucune suppression.
Sortie : parcours quotidiens identiques sur deux navigateurs et téléphone, sans installation Obsidian. Retour : conserver le bridge.

## L4 — Mother Link et jobs multimachine (P1, parallèle L3 après L2)
- [ ] Recette physique Linux/Windows/ARM : boot sans session, disponibilité Ollama, certificats, reboot, coupure, réapparition, drain et révocation.
- [ ] Remplacer catalogue statique par registre approuvé et états TTL. Conserver validation digest/capacités, baux et isolation.
- [ ] File persistante jobs (d'abord lecture/inférence/recherche sans effet financier) : idempotence, deadlines, cancellation, quotas et logs. Worker recherche distinct de l'identité inférence.
- [ ] Tests : deux inférences indépendantes, nœud saturé, nœud offline, coordinateur redémarré, bail expiré, double livraison, panne après premier token. Pas de retry des effets inconnus.
Sortie : ajout de troisième machine sans éditer le code ni IP codée en dur ; service dégradé explicite ; preuve qu'aucune inférence cloud ne se produit. Retour : pool existant et configuration sauvegardée.

## L5 — Mémoire et veille indépendantes (P1/P2, dépend L2)
- [ ] Inventaire coffre unique, historique, notes, liens, pièces jointes, RSS OPML, favoris/états. Snapshot cohérent et manifeste hash.
- [ ] Import à blanc dans stockage cible ; comparaison nombres/IDs/hash/révisions, conflits conservés, recherche et restauration.
- [ ] Collecteur RSS minimal sans IA, planification, déduplication, sécurité URLs, règles françaises et budgets éditoriaux ; ne pas perdre 48 sources de réserve.
- [ ] Test d'édition concurrente, sauvegarde/restauration, reindexation, disponibilité sans GPU. Bascule d'autorité seulement après accord, éviter double écriture ; Drive reste référence jusque-là.
Sortie : données intégrales vérifiées et lecture/écriture multi-appareils. Retour : export des changements récents et réconciliation avant réactivation ancien coffre, jamais écrasement.

## L6 — Sonic, Quant, Projects et n8n (P2, dépend L2/L3)
- [ ] Sonic : application Vite autonome, corpus Strudel local, samples/provenance, isolation JS et licence ; tests audio réel, STOP, patterns, import/export et sauvegarde.
- [ ] Quant : console autonome authentifiée, API lecture seule distincte, affichage simulation vs réel explicite ; tests refus d'ordres, isolation identifiants, maintenance CLI inchangée. Jobs backtest/Hyperopt en conteneur séparé avec ressources bornées et résultats reproductibles.
- [ ] Projects : réutiliser DAG, worktrees, receipts, budgets, sandbox et arrêt urgence ; aucun shell arbitraire depuis UI publique.
- [ ] n8n facultatif : intégrations explicites, webhooks authentifiés, secrets indépendants, panne n8n sans panne chat.
Sortie : chaque application fonctionne indépendamment du chat et des autres modules. Retour : consoles existantes et aucun changement de moteur actif.

## L7 — Internet et exploitation (P0 avant ouverture, dépend L2-L6 pour parité complète)
- [ ] Valider placement VPS/local, domaine, confidentialité, réseau privé et sauvegardes chiffrées ; inventaire capacité réelle.
- [ ] Déployer instance de recette sur Coolify avec réseau privé WireGuard/Tailscale candidat, TLS, firewall deny-by-default et seules routes HTTPS exposées.
- [ ] Audit auth, sessions, brute force, CSRF, SSRF, fuite logs, ports, CORS, origine Sonic, secrets, permissions workers, restauration.
- [ ] Recette externe depuis téléphone hors Wi-Fi : accès authentifié, refus anonyme, workers offline/reboot, données cohérentes.
- [ ] Déploiement progressif avec images épinglées, healthcheck, rollback documenté et surveillance. Pas de bascule DNS ou ouverture firewall sans validation opérateur.
Sortie : accès distant sécurisé, restauration prouvée, procédures de mise à jour et arrêt. Retour : retirer publication gateway, restaurer image/config et données selon migrations réversibles, vérifier accès local.

## L8 — Retrait facultatif d'Obsidian et rationalisation (P2, dépend L5-L7)
- [ ] Parité fonctionnelle signée, export notes et favoris vérifié ; conserver adaptateur optionnel et sauvegarde.
- [ ] Déplacer progressivement dossiers vers structure cible seulement après tests et correction chemins CI/systemd/Compose.
- [ ] Archiver les références anciennes, mettre à jour ADR/README/AGENTS après approbation. Ne supprimer aucun dépôt, historique ou données.
Sortie : Mother autonome et Obsidian non nécessaire. Retour : réinstaller client compatible, réimporter export vérifié.

## Commandes de départ (lecture et tests en clone isolé)
```bash
git fetch origin
git worktree add --detach ../mother-os-audit 6cda37e47bd8e772585f82f9036ea7871b8bcff5
cd ../mother-os-audit
git status --short
git log --left-right --cherry-pick --oneline HEAD...origin/feat/sonic-lab-finition
git log --left-right --cherry-pick --oneline HEAD...origin/feat/mother-tool-guard
git diff --stat HEAD...origin/feat/sonic-lab-finition
git diff --check
(cd components/super-ia && npm ci --ignore-scripts && npm run build && node --test tests/*.test.mjs)
(cd components/mother-link && go test -race ./... && go vet ./...)
```
Les commandes npm/Go téléchargent des dépendances si absentes ; exécuter sur environnement de confiance, sans secrets de production. Pour Sonic et Quant, reproduire les workflows épinglés de leurs branches et utiliser uniquement fixtures/volumes isolés, jamais le moteur actif. Aucune commande ci-dessus n'a été exécutée dans cette étude.

## Première décision attendue
Valider D1 : cockpit web principal, Obsidian facultatif, local-only maintenu, pas de modification production. Puis L0 uniquement. Les lots suivants nécessitent leurs propres preuves.
