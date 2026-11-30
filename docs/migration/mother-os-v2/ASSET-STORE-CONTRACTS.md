# ASSET-STORE-CONTRACTS — contrats communs Creative Foundation (V05B)

Date : 2026-11-30. Implémentation : `components/super-ia/src/creative/contracts.ts`. Aucun service implémenté (V14) — contrats uniquement.

## Interfaces
- `AssetId` = SHA256 hex ; `AssetDescriptor` (chemin logique, taille, mime, hash, métadonnées, tags, projet, `derivesFrom`, `provenance`) ; `ProvenanceRecord` (source, date, outil+version, recipeHash).
- `AssetStore` : `putOriginal` (immuable), `getDescriptor`, `verify` (hash), `listByProject`.
- `DocumentStore` (Markdown + frontmatter, `writeExclusive` sans écrasement, backlinks) ; `SearchIndex` (FTS + embeddings locaux).
- `DerivativeJob` (entrée, recette, statut, worker) ; `CreativeRecipe` (voir PHOTO-RECIPE-SPEC) ; `ProjectManifest`.

## Règles
Originaux immuables et **jamais dans Git** ; dérivés = cache régénérable (`derivatives/<hash>/<recipeHash>.<ext>`) ; traitements distribués via file de jobs bornée (V06) ; sauvegardes chiffrées restic ; Drive autorité des notes uniquement pendant la transition vers Mother Memory.

## Permissions (étendues dans `core/modules/types.ts`)
Lecture `asset-read` / import `asset-import` / transformation `asset-transform` / export `asset-export`, plus `photo-read/write`, `darkroom-read/write`, `creative-read/write`, `memory-write`.

## Registre
Modules `asset-store`, `mother-memory`, `photo-lab`, `darkroom`, `creative-lab` déclarés état **`planned`** (V08/V14–V17), capacités vides, visibles dans `/api/modules` sans annoncer de fonctionnalités inexistantes.
