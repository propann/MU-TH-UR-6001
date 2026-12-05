# Rapport V07 — Mother Desktop

- **Objectif** : première interface web autonome de Mother OS V2 (Vite + TypeScript + React), servie localement, remplaçant progressivement Obsidian.
- **Base** : `feat/mother-v2-desktop` depuis `4977dc0` (V06). Mode BUILD CONTRÔLÉ.
- **SHA** : branche locale, commits de code et de documentation séparés (voir `git log`).

## Fichiers modifiés / créés

| Fichier | Rôle |
|---|---|
| `components/super-ia/apps/mother-desktop/` (package.json, vite.config.ts, tsconfig.json, index.html, src/main.tsx, src/api.ts, src/App.tsx, src/styles.css) | Application cockpit (React 18.3.1, Vite 6.4.6, TS 5.8.3 — `npm audit` : 0 vulnérabilité) |
| `components/super-ia/apps/mother-desktop/tests/browser-smoke.mjs` | Recette navigateur CDP contre le vrai serveur (loopback, controlHome temporaire) |
| `components/super-ia/src/web/server.ts` (~l. 1346) | Route `GET /desktop` + `/desktop/*` : sert le build statique, anti-traversée, `Cache-Control: no-store`, 404 si build absente |
| `components/super-ia/src/core/modules/types.ts` | Permission `ui-read` ajoutée au contrat |
| `components/super-ia/src/core/modules/planned-modules.ts` | Module `mother-desktop` déclaré `active` (v0.1.0) |
| `components/super-ia/tests/mother-desktop.test.mjs` | 5 tests de non-régression HTTP |
| `docs/migration/mother-os-v2/MOTHER-DESIGN-SYSTEM.md`, `MOTHER-DESKTOP-ARCHITECTURE.md` | Documentation |

## Commandes réellement exécutées

```bash
cd components/super-ia/apps/mother-desktop && npm run build   # PASS (index-*.js 151,76 kB, index-*.css 4,04 kB)
cd components/super-ia && npm run build                        # tsc PASS
node --test tests/*.test.mjs                                   # 322 pass / 0 fail (317 existants + 5 nouveaux)
python3 -m unittest tests.test_obsidian_migration              # OK (2 tests, depuis la racine du clone)
cd components/mother-link && go test ./... && go vet ./...     # ok / PASS
CHROME_BIN=/snap/bin/chromium node apps/mother-desktop/tests/browser-smoke.mjs  # ALL PASS
git diff --check                                               # PASS
```

## Résultats de la recette navigateur (8/8 PASS)

1. Chargement du cockpit : 14 espaces de navigation rendus.
2. Home : `/healthz` = EN LIGNE + `localOnly`, inventaire réel (`mother-desktop` actif, ≥4 badges `planned`).
3. Photo Lab : panneau « Module en état « planned » » — aucune fonctionnalité simulée.
4. Chat : envoi réel, **réponse reçue d'un modèle local** (SSE fonctionnel).
5. Mother Link : inventaire des nœuds rendu.
6. Settings : jeton appliqué « mémoire uniquement », `localStorage` vide.
7. Confinement : `performance.getEntriesByType('resource')` = aucune ressource hors de l'origine loopback (pas de CDN).
8. Aucune exception JavaScript, aucune erreur console.

## Tests HTTP ajoutés (5/5 PASS)

`/desktop` sert le HTML local (no-store, références `/desktop/assets/*`, aucun `http://`) ; assets servis avec les bons MIME ; traversée de répertoires non divulguée (404 après normalisation URL, 404 sur `%2e%2e`, contenu jamais exposé) ; ressource inconnue → 404 ; `/api/modules` expose `mother-desktop` (active) et les modules planifiés V08/V14–V17.

## Incertitudes

- La traversée littérale `..` est normalisée par le constructeur `URL` avant le routage : le garde-fou `startsWith(root + sep)` reste une défense en profondeur mais n'est pas atteignable via HTTP standard (testé : aucun leak).
- Le chat dépend de la disponibilité d'un modèle local ; sans modèle, l'erreur réelle est affichée (comportement voulu).

## Recommandations

- Faire recette visuelle opérateur de l'interface (rendu réel vs. captures).
- V12 (gateway HTTPS) reste le prérequis avant toute exposition Internet ; le Bearer en HTTP clair n'y serait pas suffisant.
- Ne pas persister le jeton : comportement volontaire, à documenter pour les opérateurs.

## Critères de fermeture

- [x] 322/322 tests Super IA (≥ 317 requis), migration OK, Go OK, `git diff --check` OK.
- [x] Build Vite reproductible, servi sur `/desktop`, dev isolé sur 5173.
- [x] Recette navigateur 8/8 PASS en environnement isolé.
- [x] Aucune modification de production, aucun push, aucune fusion main/develop, aucun déploiement, aucun secret.
