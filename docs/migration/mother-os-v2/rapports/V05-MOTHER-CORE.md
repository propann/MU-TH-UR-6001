# V05 — Mother Core (première extraction fonctionnelle)

Date : 2026-11-30. Branche `feat/mother-v2-core` (depuis `f9afaf4`). Arrêt après la première extraction, conformément à l'ordre.

## Phase A — Fondation
- `FOUNDATION-BASELINE.md` + `MIGRATION-V2-NEXT-STEPS.md` créés (absents).
- Cartographie de `src/web/server.ts` (1 390+ lignes) : routes `/healthz`, `/api/obsidian/token` (loopback), `/api/modules` (nouveau), arena, projects/sync, connections, credentials, ai/metrics, ai/nodes, chat/models, chat (SSE), conversations, trading, speech, knowledge, memory, vault, agent/order (501), machines, console/*, pages `/`, `/matrix`, `/api/overview`. États partagés : KnowledgeStore (SQLite), ChatNodePool, MotherMetrics, ConsoleManager, stores machines/connections/arena/safety.
- Interfaces définies : `ModuleDescriptor`, `Capability`, `ModuleRegistry`, `ModuleInventoryEntry`, `Permission` (`src/core/modules/types.ts`).

## Phase B — Première extraction (livrée)
- `src/core/modules/registry.ts` : registre borné (64), validation ID/version/état, unicité, `inventory()` asynchrone avec sondes de santé encapsulées.
- `src/core/modules/core-modules.ts` : déclaration des 11 modules existants **sans toucher leurs implémentations**.
- `src/web/routes/modules.ts` : première route extraite du monolithe (pattern `web/routes/*`).
- `server.ts` : instanciation du registre + route `GET /api/modules` ; `obsidian-entry.ts` : route ajoutée à la liste blanche (donc Bearer exigé sur le LAN).

## Phase C — Indépendance Obsidian
Documentée (contrats) : Obsidian = adaptateur client ; bridge conservé ; aucune donnée déplacée ; SQLite/Markdown conservés.

## Phase D — Endpoint interne
`GET /api/modules` : id, version, état, capacités, dépendances, santé, permissions — **test négatif** : aucun secret/chemin absolu dans la réponse ; LAN sans Bearer → 401, avec Bearer → 200, POST → 404.

## Phase E — Qualification

| Commande | Résultat |
|---|---|
| `npm run build` | PASS |
| `node --test tests/module-registry.test.mjs` | 2/2 PASS |
| `node --test tests/*.test.mjs` | **312/312 PASS** (310 préservés + 2 nouveaux) |
| `python3 -m unittest tests.test_obsidian_migration` | 2/2 PASS |
| `go test ./...` mother-link | PASS |
| `git diff --check` | PASS |

Protections conservées : mTLS, SSRF, auth LAN, Tool Guard, local-only, Quant read-only. Aucun moteur de trading démarré.

## Limites / suite
- Le registre est en mémoire (V06 : persistance). Les sondes de santé sont superficielles. Prochaine extraction : domaine conversations/mémoire ou routage modèles, avec tests comparatifs avant/après.

## Commits (branche `feat/mother-v2-core`, aucun push)
- code : contrats + registre + route + tests
- docs : FOUNDATION-BASELINE, MIGRATION-V2-NEXT-STEPS, MOTHER-CORE-CONTRACTS, MODULE-REGISTRY, ce rapport
