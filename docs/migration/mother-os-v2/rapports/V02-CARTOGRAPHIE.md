# V02 — Cartographie du code (audit préliminaire, mode PLAN)

Date : 2026-11-30. Clone `MU-TH-UR-6001-vibe`, HEAD `0fdfffc`, base RC5 `6cda37e…`. Lecture seule.

## Inventaire sourcé
- **super-ia** : entrées `server.ts` (délègue à `dist/web/server.js`) et CLI `src/index.ts` (17 domaines). Cœur : `src/web/server.ts` (1 390 l., `127.0.0.1:3210` défaut, entrée Obsidian `0.0.0.0:8765` préfixe `/ia/`), `page.ts` (2 074 l.), `obsidian-entry.ts` (liste blanche 19 routes). Persistance : SQLite + coffre `~/GoogleDrive/SuperIA-Vault`, `~/Inbox`.
- **mother-link** : Go, mTLS, routes `/v1/*`, proxy Ollama, séparation identités Quant/télémétrie.
- **freqtrade (Quant Core)** : Python (~12 400 l.), scripts `quant_*`, console Next.js, dry-run.
- **Az-N8N** : compose + scripts de validation. Intégrations : plugins Obsidian, `sonic-repl`.
- Racine : `config/services.yaml` (8765 sans auth applicative), `scripts/*.sh`, `tests/test_obsidian_migration.py`.

## Flux réels (Mermaid)
Obsidian → (HTTP/SSE `/ia/` 8765, sans auth) → `obsidian-entry.ts` → `server.ts:3210` → {KnowledgeStore SQLite, ChatNodePool 11434/11435 + Mother Link mTLS → Ollama LAN, quant-tools lecture seule → Quant Core dry-run, Piper, Az-N8N, Sonic Lab}.

## Classification (proposition)
Réutiliser : `obsidian-entry.ts`, Mother Link mTLS, helper `tests/http-memory.mjs`. Extraire : `server.ts`/`page.ts` (V05). Adapter : Quant (V11), double lockfile. Archiver : anciens adaptateurs cloud (protections conservées). Orphelins candidats à confirmer : modules à fichier unique (`src/tools`, `src/ui`, `src/utils`, `src/arena`) — un module à un fichier n'est pas nécessairement orphelin. Dépendances du diagramme démontrées uniquement.

## Chemins fixes / données persistantes
Ports 3210/8765/11434/11435 ; `~/GoogleDrive/SuperIA-Vault`, `~/Inbox` ; `NODE='/home/azoth/.local/bin/node'` dans le test racine (non portable, corrigé en FIX-01).

Aucun déplacement de code.
