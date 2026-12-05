# P1 — Qualification finale GAMMA

Base P1 : f4b0fb923f13f7030fc83f5f272a60830af10365
Develop P0 : ebcecb487298c933a5b13272573051cfc4cdea33

Comparaison depuis cbe9ccd : 45 chemins P1, 10 chemins P0, intersection vide. Intégration par arbre avec deux parents, conservation des blobs P0. Aucun changement de develop/main.

## Gate 0
- GAMMA uniquement pour exécution locale ; pas de nouveau développement parallèle.
- git fetch origin ; vérifier le SHA de la branche integration/p1-convergence ; worktree propre et isolé. Ne jamais reset les travaux locaux.
- Inventorier versions Node, npm, Go, Python, Bun, Chromium, espace disque. Utiliser les versions de CI et lockfiles.
- Exécuter scanner P0 suivant le workflow public-safety.yml avant publication. Aucun secret ou artefact privé dans Git.

## Gate 1 — builds et tests
- components/super-ia : npm ci si lockfile présent, npm run build, npm test.
- apps/mother-desktop : installation verrouillée, npx tsc --noEmit, npm run build.
- integrations/sonic-repl : installation verrouillée, build et recette audio existante.
- components/command-arcade : installation verrouillée, npm run typecheck, npm test, npm run build.
- components/freqtrade : environnement Python isolé, requirements-research.txt, python -m compileall -q scripts strategies, python -m unittest discover -s tests ; console Bun selon quant-core.yml. Aucun bot, téléchargement historique ou trading.
- components/mother-cloud : go test -race ./... ; node --test tests/*.test.mjs ; docker compose -f docker-compose.yml -f docker-compose.novpn.yml config --quiet (sans afficher secrets). Ne pas lancer stack production.

## Gate 2 — recette isolée
Port 3250, home et coffre synthétiques, aucune donnée réelle. Vérifier SHA embarqué et routes Desktop. Arcade, Sonic audio réel avec navigateur, 3 partitions, mixer, sauvegarde/restauration, alias locaux, copilote avec modèle local autorisé si disponible (pas de coût externe), proposition/refus/application, conflit. Memory note/canvas, versions, journal concurrent, corbeille, lecture seule et planificateur trois voies. Backup V1 et copie chiffrée avec clé synthétique, corruption et mauvaise clé. NOVPN mTLS et reprise sur configuration isolée seulement si certificats de test disponibles. Ne pas arrêter ni modifier production, Tailscale, IONOS, bots.

## Gate 3 — rapport
SHA exact, commandes, codes de sortie, nombres de tests, preuves audio et limitations. Tout FAIL bloque promotion ; aucune correction code improvisée, remonter diagnostics à ChatGPT. Publier uniquement rapport technique expurgé sur branche P1, après contrôle P0 et coordination. Pas de merge develop/main, pas de release ni déploiement sans validation.

## Hors périmètre P1
Synchronisation réelle hors ligne et pièces jointes en écriture, bascule coffre IONOS, activation automatique du chiffrement, retrait VPN, copilote transversal, performance flotte. Leur conception ou préparation n'est pas une livraison opérationnelle.
