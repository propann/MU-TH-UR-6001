# MOTHER-ASSET-STORE — V14 (première livraison, backend local SSD)

Date : 2026-12-01. Branche : `feat/mother-v2-asset-store` (depuis RC2 `9160e6b`).

## 1. Architecture (séparation moteur métier / backend de stockage)

```
Mother Desktop (AssetSpace) ──HTTP──► /api/assets/* ──► AssetService (métier, contrats V05B)
                                                        │
                                                        ▼
                                              StorageBackend (interface)
                                                        │
                                          ┌─────────────┴──────────────┐
                                          ▼                            (futurs backends RC3/RC4,
                                    LocalSsdBackend                 Mother Cloud, Pi 5, S3/MinIO
                                    (implémenté, testé)             préparés, NON implémentés)
```

- `src/creative/backends/types.ts` — interface `StorageBackend` (originals immuables SHA256, dérivés en cache).
- `src/creative/backends/local-ssd.ts` — backend **local SSD** : `<root>/originals/<shard>/<sha256>`, `derivatives/<asset>/<recipeHash>.<ext>`, écritures atomiques, racine explicite (`MOTHER_ASSET_ROOT` ou `<home>/assets-store`), **hors du coffre documentaire** — aucun lien avec Mother Memory (pas un second système documentaire : les notes restent dans le coffre, les assets binaires/originaux ici).
- `src/creative/asset-service.ts` — moteur métier : `putOriginal` (immuable, id=SHA256), descripteurs, **versions des métadonnées**, recherche lexicale, **file de jobs de dérivés** (recettes validées schéma fermé, aucune exécution de code), manifeste de sauvegarde par empreintes.
- `src/web/routes/assets.ts` — API loopback : health, liste, recherche, import (base64, ≤ 25 Mo), content, verify, metadata, versions, derivatives, backup/manifest.

## 2. Contrats V05B implémentés

`AssetId`=SHA256, `AssetDescriptor`, `ProvenanceRecord`, `AssetStore` (putOriginal/getDescriptor/verify/listByProject), `DerivativeJob`, `CreativeRecipe` + validation stricte des ops (bornes numériques, formats whitelistés). Permissions `asset-read/import/transform/export` déclarées dans le registre.

## 3. Ce qui est réel / ce qui est délibérément non simulé

- **Réel** : stockage originaux, SHA256, métadonnées, provenance, versions, recherche, associations projet, manifeste de sauvegarde, module `asset-store` actif dans `/api/modules`, espace Asset Store dans Desktop (recette Chromium 5/5).
- **Non simulé** : le traitement d'images (miniatures/dérivés) — les jobs sont enregistrés puis **échouent explicitement** « aucun worker d'images local (V15 Photo Lab requis) ». Aucun rendu fictif.

## 4. Qualification (2026-12-01)

- Tests unitaires `tests/asset-store.test.mjs` : **7/7 PASS** (immutabilité SHA256, traversées refusées, versions/recherche/projet, recette validée + job non simulé, manifeste, persistance, backend).
- Suite complète : **370/370 PASS** (363 existants préservés + 7 nouveaux).
- API live sur 3220 : health, import, list, search, content, verify, manifest OK ; `../evil.txt` → refus ; id invalide → 404.
- UI Chromium : nav Asset Store, table, SHA256 affiché, asset synthétique listé — **5/5 PASS**.
- Perf documentaire (coffre réel 685 fichiers) : recherche < 10 ms, ~11 Mo RAM.

## 5. Limites et suite

- Backend unique local SSD ; l'interface `StorageBackend` est prête pour Mother Cloud (RC3) sans toucher au métier.
- Dérivés images = V15 (Photo Lab : LibRaw/sharp). Sauvegardes effectives = restic externe sur le manifeste (RC3 LOT 5).
- Aucun original en Git ; aucun contenu personnel testé.
