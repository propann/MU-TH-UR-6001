# PHOTO-LAB-BENCHMARKS — V15B LOT 9 (mesures réelles, PC fixe Pop!_OS)

Date : 2026-12-01.

| Opération | Entrée | Résultat | Durée | RSS pic |
|---|---|---|---|---|
| raw-develop DNG (isolé, fils) | 3474×2314 | RGB 8 bits 24,1 Mo | **2 565 ms** | **284 Mo** |
| raw-develop via API live (3220) | DNG + EV+1/4000K/HL−30 → JPEG 800px | dérivé stocké | **2,8 s** (total incl. export) | — |
| thumbnail 6000×4000 | JPEG | 320 px | 19 ms | heap ~7 Mo |
| preview 6000×4000 | JPEG | 1600 px | 66 ms | ~7 Mo |
| image-export 6000×4000 | JPEG | JPEG q80 | 220 ms | ~7 Mo |
| contact-sheet 6 tuiles | 6000×4000 | planche 1200×480 | 79 ms | ~7 Mo |
| import + dédup + EXIF | DNG 13 Ko | asset SHA256 | < 100 ms | — |

Latence des réglages (UI) : l'aperçu est un dérivé mis en cache (derivKey) — pas de re-décodage RAW à chaque curseur. Le re-décodage complet n'a lieu que sur export final.
