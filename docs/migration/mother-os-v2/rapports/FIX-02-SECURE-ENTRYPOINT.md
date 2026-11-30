# FIX-02 — Secure entrypoint (point d'entrée racine Super IA)

Date : 2026-11-30. Branche `fix/v2-foundation-ci`. Mode BUILD contrôlé. Aucun déploiement, merge, changement systemd réel ; aucun secret ; tests en environnement isolé uniquement.

## Analyse — consommateurs de l'ancien serveur

- `components/super-ia/server.ts` (22 l.) : écoutait `0.0.0.0:3000` avec `allowRemote:true, noAuth:true` et un `tokenPath` inexistant — entrée non sécurisée, consommée par `npm start` / `npm run dev` (`package.json:11-12`).
- `config/superia-web.service` (production) : `node dist/index.js web --host 127.0.0.1 --port 3210 --obsidian-port 8765` — passe par la CLI, **non concerné**, ports 3210/8765 inchangés.
- `src/web/cli.ts` (`superia web serve`) : options historiques `--allow-remote`, `HOST`, `SUPERIA_ALLOW_REMOTE`, `ALLOW_REMOTE`.
- `src/web/server.ts` : option `allowRemote` + contournement de la garde boucle locale (lignes 565-567).
- Aucun script shell ni unité versionnée ne référence `server.ts` directement (hors docs).

## Développement (diff)

1. **`components/super-ia/server.ts`** — réécrit en wrapper mince : `startWebServer({})` → écoute **127.0.0.1:3210 par défaut**, aucune option d'exposition réseau. Suppression de `0.0.0.0:3000`, `allowRemote`, `noAuth`, `tokenPath`.
2. **`src/web/server.ts`** — `allowRemote` retiré de `WebServerOptions` ; la garde devient inconditionnelle : toute adresse hors boucle locale est refusée (`refuse toute écoute hors boucle locale`).
3. **`src/web/cli.ts`** — `--allow-remote` et variables `*_ALLOW_REMOTE`/`HOST` supprimés du calcul ; `--host` accepté (refusé si non loopback) ; usage mis à jour ; `localOnly: true` fixe. `npm start`/`npm run dev` (via `server.ts`) et `superia web serve` convergent vers le même démarrage sécurisé.
4. **Non modifiés** : port de production 3210, entrée Obsidian 8765 (`obsidianPort` intact), contrats HTTP/SSE, protections Quant et local-only.

## Tests de non-régression (nouveau fichier `tests/secure-entrypoint.test.mjs`, 5 tests)

- Refus de `0.0.0.0` / `::` **même avec `ALLOW_REMOTE=1`/`SUPERIA_ALLOW_REMOTE=1`** et même avec l'ancienne option `allowRemote:true` passée.
- Adresse d'écoute par défaut `127.0.0.1`, `/healthz` → `{ok:true, localOnly:true}`.
- Contrat HTTP préservé : `GET /` (200 HTML) et `GET /api/chat/models` (200, `{models:[…]}`).
- Garde statique : `server.ts` racine ne contient plus `0.0.0.0`/`allowRemote`/`noAuth`/`tokenPath`.
- Cohérence des commandes : `pkg.scripts.start === pkg.scripts.dev`.

## Résultats (commandes exécutées)

| Commande | Résultat |
|---|---|
| `npm run build` (tsc) | OK |
| `node --test tests/secure-entrypoint.test.mjs` | **5/5 OK** |
| `node --test tests/*.test.mjs` (suite complète) | **272/272 OK** (267 + 5 nouveaux) |
| `python3 -m unittest tests.test_obsidian_migration` | 2/2 OK |
| `go test ./...` (mother-link) | OK |
| `node dist/index.js --help` | usage `web` cohérent, loopback |
| `git diff --check` | OK |

## Risques résiduels

- L'entrée LAN Obsidian 8765 reste sans authentification applicative (P0 V04) : **hors périmètre de ce lot** (bridge Obsidian non modifié), à traiter en V04/V12.
- Le mutex `busy` du plugin Quant (risque UX) reste documenté en FIX-01B.
- `npm start` nécessite `dist/` compilé (inchangé par rapport à avant).

## Critères de fermeture

- [x] Écoute non sécurisée neutralisée, loopback par défaut, options historiques supprimées.
- [x] Tests de non-régression créés et verts ; suite complète 272/272.
- [x] Rapport archivé ; commits distincts (technique + doc) sur `fix/v2-foundation-ci`.
- [ ] Revue opérateur ; aucun push effectué.
