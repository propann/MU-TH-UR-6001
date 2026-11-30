# V06 — Mother Link V2 (première implémentation fonctionnelle)

Date : 2026-11-30. Branche `feat/mother-v2-link` (depuis `a096975`). Arrêt après la première implémentation, conformément à l'ordre.

## Phase A — Audit
Transport Go mTLS (identités séparées, digest épinglé, `/v1/*`) et ChatNodePool (baux mémoire, Link avant legacy) **réutilisés sans modification** ; registre V05 et contrats V05B comme base. Manquants identifiés : registre dynamique de capacités, contrat de tâches, file persistante + worker → développés en B–D.

## Phases B–D
- `src/link/capabilities.ts` : MachineDescriptor (CPU/arch/RAM/GPU-VRAM/stockage/modèles/capacités par type `operational|planned`/état/charge/permissions/identité) + sélection (capacité operational + permission + ressources + charge ; refus si aucune).
- `src/link/jobs.ts` : contrat JobRecord (id, type, implemented, entrées/sorties déclarées, priorité, ressources, timeout, idempotence, état, progression, provenance, journal borné) + file JSON persistante atomique 0600, **bornée 1000**, reprise après interruption (running→queued), annulation. Types : inference, embedding, thumbnail, raw-develop, image-analysis, audio-render, backtest (non implémentés = jamais exécutés).
- `src/link/worker.ts` : worker à gestionnaires simulés uniquement — **aucun shell/commande distante** (test anti-exec) — avec timeout, progression, sélection machine et refus explicite.
- Module `mother-link` : capacité `job-queue` déclarée.

## Phase E — Sécurité
mTLS et identités séparées préservés (Go inchangé) ; pas de shell arbitraire ; pas de secrets dans les tâches ; Quant read-only/dry-run et inférence locale intacts ; aucune ouverture de port.

## Phase F — Qualification
| Commande | Résultat |
|---|---|
| `npm run build` | PASS |
| `node --test tests/mother-link-v2.test.mjs` | 3/3 PASS |
| `node --test tests/*.test.mjs` | **317/317 PASS** (314 préservés) |
| `go test -race ./... && go vet ./...` | PASS |
| migration 2/2, `git diff --check` | PASS |

Tests 100 % simulés (machines fictives, hash fictifs) ; aucune donnée personnelle réelle ; aucun moteur de trading démarré ; aucun déploiement.

## Livrables
MOTHER-LINK-V2.md, DISTRIBUTED-JOBS-CONTRACT.md, WORKER-CAPABILITIES.md, ce rapport. Commits distincts code/doc sur `feat/mother-v2-link` (aucun push).
