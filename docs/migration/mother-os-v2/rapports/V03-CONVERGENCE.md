# V03 — Convergence Git (audit préliminaire, mode PLAN)

Date : 2026-11-30. Base RC5 `6cda37e…`. Refs locales uniquement, aucune fusion.

## Matrice (merge-base / ahead / behind vs RC5)
- Contenus dans RC5 (ancêtres) : `develop` (0/251), `feat/mother-link-services-rc5` (identique), `research/quant-lab-v2` (0/8 — **Quant V2 entièrement contenu**), `integration/obsidian-local-rc4` (0/52), `feat/superia-local-only`, `feat/mother-link`, `feat/rag-local-fts5`.
- `main` : 1 commit unique `c1abba0` (merge PR #2 de develop), 466 derrière.
- Divergentes : `feat/sonic-lab-finition` (81 commits uniques, merge-tree propre, 3 fichiers en recouvrement sémantique dont `server.ts`), `feat/mother-tool-guard` (6 commits non équivalents, merge-tree propre, recouvrement `server.ts` + workflow), `feat/quant-trading-independant` (2 commits, **15 fichiers en conflit**), `feat/obsidian-mcp` (21 commits dont correctifs sécurité : Bearer 8765, redirects SSRF, CSP, Host — **21 fichiers en conflit** incluant `server.ts`), `feat/eio-hyperliquid-recherche` (12 commits).

## Stratégie proposée (ordre)
1. main (`c1abba0`) → 2. Tool Guard (6 commits, tests chat-policy) → 3. Sonic finition (81 commits, protéger le corpus, résoudre les 3 fichiers communs) → 4. Quant V2/RC4/develop/RAG : rien → 5. quant-trading-independant, obsidian-mcp, eio (résolution manuelle des conflits, sécurité obsidian-mcp en priorité).

Aucune fusion réalisée.
