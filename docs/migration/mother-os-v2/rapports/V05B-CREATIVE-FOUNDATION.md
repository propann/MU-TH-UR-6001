# V05B — Creative Foundation

Date : 2026-11-30. Branche `feat/mother-v2-creative-foundation` (depuis `f521214`, docs de `2948e88` récupérées sans écraser V05).

## Phase A — Convergence documentaire
Docs de `research/mother-v2-vision` récupérées (études ×5, ROADMAP) ; AGENTS.md, ARCHITECTURE-CIBLE.md, MISSIONS-VIBE.md, ROADMAP-MOTHER-V2.md harmonisés : V14=Asset Store, V15=Photo Lab, V16=Darkroom, V17=Creative Lab, Memory=V08 (pas de duplication), finalité « connaissance, création, ingénierie », Drive = référence transition uniquement.

## Phase B — Contrats communs (code)
`src/creative/contracts.ts` : AssetStore, AssetDescriptor, DocumentStore, SearchIndex, DerivativeJob, ProvenanceRecord, CreativeRecipe, ProjectManifest + permissions read/import/transform/export. Registre : état `planned` ajouté, 5 modules futurs déclarés (`planned-modules.ts`), exposés via `/api/modules` sans capacités fictives. Aucun service implémenté.

## Phase C — Photo Recipe
`src/creative/photo-recipe.ts` : `validateRecipe()` (JSON schemaVersion 1, allowlist 11 opérations déterministes, bornes numériques, semver) + `recipeHash()` SHA256. **Aucune exécution JS** (test anti-eval sur le source). Spéc complète : PHOTO-RECIPE-SPEC.md (presets, lot, DSL futur compilant vers JSON, interactions Photo×Sonic en V17).

## Phase D — Qualification
| Commande | Résultat |
|---|---|
| `npm run build` | PASS |
| `node --test tests/creative-contracts.test.mjs` | 2/2 PASS |
| `node --test tests/*.test.mjs` | **314/314 PASS** (312 préservés) |
| migration 2/2, go test, `git diff --check` | PASS |

Aucune lecture de photos personnelles, aucune migration de données, aucune dépendance photo installée, aucun déploiement.

## Livrables
CREATIVE-FOUNDATION.md, ASSET-STORE-CONTRACTS.md, PHOTO-RECIPE-SPEC.md, ROADMAP harmonisée, ce rapport. Commits distincts : contrats (code) puis documentation.
