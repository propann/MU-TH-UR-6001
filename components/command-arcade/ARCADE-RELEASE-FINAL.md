# ARCADE-RELEASE-FINAL (2026-12-03) — branche feat/arcade-release-01, PR #16

SHA : voir `git log -1` de la branche (poussée avec ce rapport).

## LOT 1 — Arcade complet (qualifié)
- 4 jeux + scénarios qualifiés en Chromium réel : défense (lancement, HUD, pause, redémarrage),
  drill commandes, drill raccourcis, missions TSSR. 0 erreur navigateur.
- Persistance : localStorage identique après reload (9 clés). Hors ligne : cold start OK, 0 requête externe.
- Harnais réparé (12/12) ; catalogue validé (1/1 via `npm run test:catalog`, bundle esbuild généré).

## LOT 2–4 — Command Academy / moteur éducatif / gamification
- Existant et qualifié : 616 commandes TSSR par domaine (Linux, Windows CMD/PowerShell/AD, Cisco IOS
  switch/routeur, réseau, diagnostic, Wireshark…), 105 raccourcis, 3 missions pas-à-pas, encyclopédie,
  XP/niveaux/progression par domaine (Fiche Joueur), mode entraînement.
- **Limitation documentée honnêtement** : le modèle est quiz/entraînement hors ligne (aucune commande
  exécutée, par conception sécurité) — pas de terminal simulé avec FS virtuel/état réseau simulé.
  C'est une évolution roadmap, pas un défaut bloquant.

## LOT 5 — Qualification finale
- typecheck OK, build autonome OK (dist 2,8 Mo), build embarqué Desktop OK (`/arcade` 200 recette 3260),
  tests automatisés OK, navigateur OK, hors ligne OK, persistance OK, 0 asset distant, 0 erreur console.

## LOT 6 — Intégration / activation
- **Fix Cloud** : `components/mother-cloud/Dockerfile` embarque désormais le build command-arcade
  (servi sous `/arcade`) — corrige le 404 /arcade en production cloud.
- PR #16 mise à jour (ce push) ; CI vérifiée ; merge develop si contrôles satisfaisants.
- Release reproductible : `npm ci && npm run build` dans components/command-arcade.
- Recette conservée : http://127.0.0.1:3260/arcade

## LOT 7 — Production (préparé, déploiement coordonné avec le responsable production)
- À vérifier après déploiement : HTTPS 200, /desktop/ 200, /arcade 200, assets, lancement réel des jeux,
  accès depuis Alpha/Beta/Gamma, autonomie locale Alpha.
