# BETA-01 — Convergence (2026-12-03, integration/mother-functional-v2)

## Sources fusionnées (HEAD vérifiés avant intégration)
- `feat/mother-service-rewire` @ eaa3ace (REWIRE-01/02 + fix `/desktop/`)
- `feat/desktop-restore-01` @ 623621e (fix `/desktop/` + `/sonic` → index.html) — **conflit `server.ts` résolu en sa faveur** (superset : dédoublonné avec le fix rewire)
- `feat/mother-command-arcade` @ fc12b39 (Command Arcade, 64 fichiers)

Base commune : `integration/nostromo-v2-unified` @ c822745. HEAD cible : 09a308d.
Préservés : Command Deck, Sonic, Memory, ateliers créatifs, Command Arcade.

## Build + tests (recette isolée, port 3250)
- Core `tsc` OK, desktop `vite` OK, sonic-repl `vite` OK.
- Tests : **414/415 pass** — le 1 échec (`mother-installer-qualification`) est **pré-existant sur la base c822745** (artefact `distributions/` non buildé, environnemental) ; `mother-connect` (flaky timing en run complet) passe en isolation.
- Recette : `SUPERIA_HOME=/tmp/beta01-home node dist/index.js web serve --port 3250 --host 127.0.0.1`

## URL recette : `http://127.0.0.1:3250/desktop`
- healthz 200, `/desktop` 200, `/desktop/` 200, `/sonic` 200, `/api/modules` 200.
- Chromium headless : titre « Mother Desktop », **11/11 onglets testés OK, 0 connexion cassée, 0 pageerror**.
