# REWIRE-02 — Restauration fonctionnelle (2026-12-03, feat/mother-service-rewire)

Base : `feat/mother-service-rewire` (REWIRE-01 @ dad7716). Production préservée, aucune ACL modifiée,
aucun déploiement IONOS.

## LOT 1 — Interface (priorité absolue)
- **Instances Mother en cours sur Beta** : recette `3220` (agent, pid recette), Ollama `11434` loopback, `8443` loopback ; aucun 3210/3230 actif localement.
- **Version NOSTROMO complète buildée** depuis `integration/nostromo-v2-unified` @ c822745 (core `tsc` + desktop `vite`).
- **URL de recette (en cours) : `http://127.0.0.1:3220/desktop`** — healthz 200.
- Command Deck + 19 ateliers présents et rendus (voir LOT 3).

## LOT 2 — Recâblage réel (correctifs appliqués sur la branche)
1. **`GET /desktop/` (slash final) → 403 corrigé** : `src/web/server.ts` renvoie désormais `index.html` — vérifié 200.
2. **`GET /sonic` → 404 corrigé** : build de `integrations/sonic-repl` (`npm run build` + `build-embedded.mjs` → `dist/sonic-engine.html`) — vérifié 200.
3. **Registre machines** : console machine `recette-01` enregistrée via `POST /api/machines/create` ; console ouverte (`POST /api/console/recette-01/open` → 200 « opening ») ; exécution de commandes indisponible ici faute de sshd local (état réel affiché : « Aucune session SSH ouverte » — pas de donnée fictive).
4. **Engineering Console / AI Lab / Chat** : routes console actives (loopback-only), `/api/ai/nodes` + `/api/ai/metrics` 200, chat SSE réel OK.
5. **Memory / Watch** : Memory create 201 + lecture sha256 + présence dans `/api/docs/tree` ; `/api/watch/status` 200.
6. **Services indisponibles = état réel** : `/api/modules` → 20 modules `active` ; onglets Projects/Automation/Quant affichent « mission ultérieure » (pas de simulation).

## LOT 3 — Qualification Chromium (headless, puppeteer)
- Boot `http://127.0.0.1:3220/desktop` : titre « Mother Desktop », **19/19 onglets cliquables et rendus**.
- **Chat réel via l'UI** : message envoyé, réponse « OK » reçue (qwen2.5:3b, nœud pop-os, inférence locale).
- **Aucune connexion cassée** : 0 erreur HTTP ≥ 400, 0 requête en échec, 0 pageerror (après correctifs 1 et 2).
- Memory : doc `rewire02-test.md` créé et relu (API 201 + sha256) ; visible dans l'arbre API (l'UI nécessite un clic d'actualisation).

## Résultats
- Commit branche : correctif `/desktop/` dans `server.ts` + rapport. dist/node_modules non versionnés.
- URL recette : **`http://127.0.0.1:3220/desktop`** (instance en cours, `SUPERIA_HOME=/tmp/rewire01-home`).
