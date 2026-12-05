# V01 — CI et qualification (audit préliminaire, mode PLAN)

Date : 2026-11-30. Clone `MU-TH-UR-6001-vibe`, HEAD `0fdfffc`, base RC5 `6cda37e…`. Lecture seule.

## Inventaire des workflows
- Racine `.github/workflows/` : `mother-ai-lab.yml` (Node 22, `npm ci --ignore-scripts`, build, `node --test` ciblé puis complet, `bash -n`), `mother-link.yml` (**5 jobs** : qualification Go, windows-desktop, coordinator, package-linux, package-windows), `quant-core.yml` (Python 3.12 + Bun console), `sonic-lab.yml` (push limité à une branche + PR).
- Imbriqués : `components/super-ia/.github/workflows/ci.yml` (main+PR, avec `npm audit`, `bash -n` ×7 install, preflight `--strict`, greps sudo/pipe), `components/freqtrade/…/ci.yml` (Python 3.11 — incohérence), `components/Az-N8N/…/ci.yml` (validate + trivy + compose éphémère).
- Tous les chemins référencés existent dans l'arbre (vérifié un par un).

## Couverture
super-ia : 65 fichiers `tests/*.test.mjs` (~267 tests) ; mother-link : tests Go `*_test.go` ; freqtrade : tests Python + console Bun ; racine : `tests/test_obsidian_migration.py` (simulation, sans service).

## Runs 46300345542 / 46300310726 / 46298785382
Logs 404 lors de l'audit et toujours inaccessibles (connecteur GitHub sans outils Actions, repo 404). **Cause non déterminée, non inventée.**

## Risques statiques prouvés
Actions non épinglées par SHA dans quant-core/freqtrade/Az-N8N ; double lockfile `package-lock.json` + `bun.lock` ; trigger Sonic limité ; `npm audit --audit-level=high` sensible aux advisories ; chemin Node fixe dans `tests/test_obsidian_migration.py:10`.

## Plan de reproduction (bac à sable, sans secrets)
`npm ci --ignore-scripts && npm run build && node --test tests/*.test.mjs` (super-ia) ; `go test -race ./... && go vet ./...` (mother-link) ; `pip install -r requirements-research.txt && compileall && unittest discover -s tests` + `bun test console/lib` (freqtrade).

Aucune correction de code dans ce passage.
