# BRANCH-CONSOLIDATION-PLAN — NOSTROMO-04C

Objectif : réduire les 60 branches distantes à 6–8 branches permanentes sans perte de code, d'historique ni de fonctionnalités.

## Phase 1 — Fondations (fait, 2026-12-01)

- Sauvegarde complète vérifiée : bundle `--all` + 7 tags annotés `archive/*` sur les branches à commits uniques et les familles clés.
- Branche candidate : `integration/nostromo-v2-unified` (base `feat/mother-nostromo-foundation` @ 560ff08 + convergence NOSTROMO-04A + correctifs Cloud/sécurité non conflictuels).
- Qualification candidate : 414/414 tests PASS, build TS OK.

## Phase 2 — Validation opérateur (en attente)

Avant toute suppression de branche distante, l'opérateur valide :

1. Le bundle de sauvegarde est restaurable (`git bundle verify` + clone test).
2. Chaque branche supprimée est contenue dans un keeper ou taguée `archive/*`.
3. Les PR ouvertes éventuelles sont fermées ou migrées.

## Phase 3 — Suppressions (après accord)

Ordre proposé, du plus ancien au plus récent, une branche à la fois avec vérification post-suppression :

1. Branches ancêtres pures (ahead=0 vs base) : `feat/mother-v2-core`, `feat/mother-v2-desktop`, `feat/mother-v2-connect`, `feat/mother-v2-link`, `feat/mother-v2-memory`, `feat/mother-v2-vault-connect`, `feat/mother-v2-watch`, `feat/mother-v2-installer`, `feat/mother-v2-first-contact`, `feat/mother-v2-installer-qualification`, `feat/mother-v2-knowledge-studio`, `feat/mother-v2-asset-store`, `feat/mother-v2-photo-lab`, `feat/mother-v2-photo-raw-engine`, `feat/mother-v2-darkroom`, `feat/mother-v2-creative-lab`, `feat/mother-v2-creative-foundation`, `integration/mother-os-v2`, `integration/mother-os-v2-rc2`, `integration/mother-v2-foundation`, `integration/obsidian-local-rc4`, `integration/sonic-rag-fts5`, `workstation/pop-os-v2`, `feat/superia-local-only`, `feat/mother-link`, `feat/mother-link-services-rc5`, `fix/v2-*` (5), `ci/mother-ai-lab`, `architecture/mother-os-v2`, `research/vibe-migration-audit`, `feat/rag-local-fts5`, `fix/sonic-lab`, `feat/sonic-lab-integrated`.
2. Branches contenues vérifiées : `feat/mother-cloud-coolify`, `workstation/thinkpad-v2` (⊆ fix-cloud-02), `feat/link-security-01`, `feat/mother-memory-ux` (⊆ nostromo-02).
3. Jamais supprimées sans tag : `feat/fix-cloud-02`, `feat/nostromo-02`, `feat/nostromo-infra-01`, `feat/mother-private-cloud-study`, `integration/mother-cloud-rc2`, `feat/sonic-lab-finition`, `feat/obsidian-mcp`, `feat/eio-hyperliquid-recherche`, `feat/quant-trading-independant`, `research/quant-lab-v2`, `docs/nostromo-foundation`, `feat/mother-tool-guard`, `research/mother-v2-vision`.

## Cible (6–8 branches permanentes)

| Branche | Rôle |
|---|---|
| `main` | historique, jamais modifié ici |
| `develop` | historique, jamais modifié ici |
| `integration/nostromo-v2-unified` | base commune de toutes les missions |
| `work/workstation` | profil PC fixe / ThinkPad |
| `work/infrastructure` | profil Cloud / Coolify (ex `feat/fix-cloud-02`) |
| `release/cloud` | branche destinée à Coolify |
| `research/quant-lab-v2` | recherche Quant (lecture seule, aucun trading réel) |

Règles : aucun force-push, aucune suppression sans validation, tags `archive/*` comme filet de sécurité permanent.
