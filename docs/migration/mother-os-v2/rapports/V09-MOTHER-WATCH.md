# Rapport V09 — Mother Watch

- **Base** : `feat/mother-v2-watch` depuis `a70036b`. Mode BUILD CONTRÔLÉ.
- **Instance de recette** : 3220 actualisée (nouveau pid géré), `SUPERIA_HOME` + `SUPERIA_DOCS_ROOT` isolés ; services 3210/8765 inchangés.

## Phase A — Audit veille existante

Veille historique = plugin Obsidian **RSS Dashboard 2.7.1** (config `.rss-dashboard-data/data.json` dans le coffre Drive — **non lu**, non autorisé). Politique récupérée depuis `docs/mother/VEILLE-RSS-ROADMAP.md` : 30 articles/jour, ~70 % français, budgets par catégorie, exclusions de titres, refresh 120 min, export OPML. Aucun composant code RSS réutilisable côté serveur (le plugin est un main.js tiers Obsidian) ; les budgets/politiques sont repris comme réglages par défaut modifiables.

## Phase B — Vérification Memory

- **Isolation confirmée** sur 3220 : processus sans `AZOTH_VAULT_PATH`/`AZOTH_INBOX_PATH` ; `/api/vault/status` → `available:false` (read-only) ; `/api/docs/status` → racine `/tmp/mother-v2-recette/docs` ; KnowledgeStore sur home isolé (0 notes).
- **Restauration de versions ajoutée et testée** (anomalie : aucun endpoint ne permettait de restaurer `.versions/`) : `GET /api/docs/versions`, `POST /api/docs/versions/restore` (restauration versionnée, jamais d'écrasement silencieux, 400/404 sur version invalide). Test complet : v1 archivée, restore → contenu v1, v2 re-versionnée.

## Phase C — Moteur Watch

`src/web/watch/store.ts` (SQLite : feeds, items UNIQUE(feedId,guid), settings) + `engine.ts` (parse RSS/Atom, OPML import/export, assainissement HTML, dédup, filtres, plafonds) + `routes/watch.ts` (12 endpoints). Transport = `webFetch` réutilisé (SSRF pinned DNS testé : loopback/169.254.169.254/::1 refusés). Planification unref'd selon `refreshMinutes`. Aucun IA en courant.

## Phase D — Interface Desktop

`apps/mother-desktop/src/Watch.tsx` : 3 panneaux (catégories+flux, articles, lecture), abonnements, actualisation, filtres (état/catégorie/texte), lu/non lu/favori/archives, **sauvegarde vers Mother Memory** (`Veille/…md`), aucun script d'article exécuté. Module `mother-watch` actif.

## Phase E — IA facultative

`POST /api/watch/items/:id/summary` : Ollama loopback, prompt « données non fiables », `summaryEnabled=false` par défaut → 409 (vérifié). Jamais d'analyse automatique.

## Phase F — Qualification

| Contrôle | Résultat |
|---|---|
| Suite Super IA | **336/336 PASS** (328 + 8 nouveaux `mother-watch.test.mjs` : parse RSS/Atom/malformé, sanitize, dédup, plafonds, filtres, OPML, états, SSRF, API, restauration versions) |
| Recette Chromium cockpit | ALL PASS |
| Recette Chromium Watch sur 3220 (données synthétiques seedées, aucun réseau) | **ALL PASS** : 3 panneaux, filtre catégorie, lecture (script article non rendu), favori, sauvegarde Memory (`Veille/` créée), résumé 409 — captures `v09-watch-*.png` |
| Migration Python / Go test+vet / `git diff --check` | OK |

Incident détecté et corrigé en cours de route : le montage `/api/watch/` retournait toujours, ce qui suspendait la route historique `/api/watch/articles` (test `knowledge-chat` passé en « cancelled ») — corrigé en respectant le booléen du handler ; 336/336 retrouvés.

## Contraintes respectées

Aucun déploiement, aucune modification production, aucune migration réelle des données Obsidian, aucun démarrage du moteur de trading, aucun push. Arrêt pour revue opérateur.
