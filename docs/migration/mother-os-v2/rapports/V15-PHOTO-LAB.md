# RAPPORT — V15 MOTHER PHOTO LAB

Date : 2026-12-01. Branche : `feat/mother-v2-photo-lab` (depuis `feat/mother-v2-asset-store` @ c42a5a5).

## Résultats par lot

| Lot | Résultat | Preuve |
|---|---|---|
| 0 Audit Asset Store | PASS | 4 tests (concurrence/dédup, limite 25 Mo + atomicité, restauration manifeste, backend distant mock) ; **bug concurrence corrigé** (tmp unique + lock persist) — 11/11 asset-store |
| 1 Moteurs | PASS (partiel honnête) | sharp 0.35.6/libvips 8.18.8 installé et benchmarké ; LibRaw/ExifTool/OpenCV/GPhoto2 absents documentés ; licences + distribution amd64/arm64/windows dans PHOTO-PROCESSING-ENGINE.md |
| 2 Import | PASS | détection octets magiques (jpeg/png/webp/tiff/cr2/orf/dng), EXIF pur TS testé (make/model/lens/ISO/fNumber/vitesse/focale/copyright/date), import individuel + lot, dédup SHA256, originaux immuables |
| 3 Worker | PASS | jobs réels metadata-extract/thumbnail/preview/image-export/contact-sheet (dérivés stockés avec recipeHash) ; raw-develop refusé explicitement (LibRaw) ; timeout 30 s, entrée ≤ 100 Mo, 16k×16k, pas de commande depuis recette |
| 4 Interface | PASS | espace Photo Lab 3 colonnes + pellicule + barre haute, zoom, clavier, note, favori, comparaison, histogramme canvas ; **recette Chromium 8/8 PASS** |
| 5 Non destructif | PASS (partiel) | luminosité/contraste/saturation/rotation/N&B/inversion/recadrage/resize/filigrane/balance couleur via recettes versionnées ; original intact vérifié SHA256 ; historique annuler/réinit UI. Courbes/netteté/hl/shadows : non implémentés (contrats `planned`) |
| 6 Export/planches | PASS | JPEG/PNG/WebP, dimensions, qualité, contact-sheet, batch ; TIFF non qualifié (documenté) |
| 7 Darkroom prep | PASS (étude) | FILM-DARKROOM-PREP.md + modèle FilmRoll ; aucune inversion approximative présentée comme pro |
| 8 Distribué prep | PASS (étude) | PHOTO-PROCESSING-ENGINE.md §distribution + roadmap RC5 ; mesures CPU/RAM faites, GPU non supposé |
| 9 Qualification | PASS | **381/381 tests** (370 préservés + 11 nouveaux) ; API live OK ; UI 8/8 ; perf mesurée ; originaux vérifiés avant/après (verify 2/2) ; aucune photo personnelle |
| 10 Docs | PASS | ETUDE-PROFONDE-PHOTO-LAB.md (existant, référencé), MOTHER-PHOTO-LAB.md, PHOTO-PROCESSING-ENGINE.md, RAW-IMPORT.md, PHOTO-RECIPE.md, COLOR-MANAGEMENT.md, FILM-DARKROOM-PREP.md, ce rapport + roadmap/changelog |

## Anomalies restantes

- raw-develop indisponible sans LibRaw (volontaire, explicite).
- V18B : conflit de port 39210 transitoire quand le port est occupé au lancement (passe au relancement) — non traité ici.
- Instances permanentes non modifiées (3230 etc.) — conforme à la mission.
