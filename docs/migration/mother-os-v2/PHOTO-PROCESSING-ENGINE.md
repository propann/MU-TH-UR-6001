# PHOTO-PROCESSING-ENGINE — Moteurs et performances réelles (V15)

Date : 2026-12-01. Mesures exécutées sur le PC fixe Pop!_OS (ce poste).

## 1. Moteurs retenus et testés

| Moteur | Rôle | Licence | État ici | Mesure réelle (entrée 6000×4000 JPEG) |
|---|---|---|---|---|
| **sharp 0.35.6 / libvips 8.18.8** | décodage JPEG/PNG/TIFF/WebP, resize, ops colorimétriques, export, planches | Apache-2.0 (libvips LGPL) | **installé, testé** (dépendance optionnelle) | thumbnail 320px **19 ms**, preview 1600px **66 ms**, export **220 ms**, contact-sheet 6 tuiles **79 ms**, heap ~7 Mo |
| **Parseur EXIF pur TS** (`src/photo/exif.ts`) | métadonnées TIFF/IFD (JPEG/TIFF/DNG/CR2/ORF) | notre code | **testé** (JPEG synthétique avec EXIF construit à la main) | < 1 ms |
| **LibRaw** | décodage RAW (CR2/ORF/DNG pixels) | LGPL | **absent** → `raw-develop` explicitement indisponible | — |
| ExifTool | EXIF complet alternatif | GPL/Artistic | absent (non requis : parseur pur couvre le besoin V15) | — |
| OpenCV | vision/recherche visuelle | Apache-2.0 | non installé (V15+) | — |
| lcms2 | profils ICC avancés | MIT | via libvips (keepIccProfile) | — |
| GPhoto2 | import APN câblé | GPL | absent (import fichier suffit en V15) | — |

## 2. Distribution

- **Linux AMD64/ARM64** : sharp embarque des binaires précompilés (`@img/sharp-linux-x64`, `linux-arm64`) — aucune compilation. LibRaw = paquet `libraw-bin`/`libraw-dev` (apt) quand le décodage RAW sera requis.
- **Windows** : binaire précompilé `sharp-win32-x64` ; LibRaw via vcpkg/conda (plus lourd).
- **Paquet .deb Mother** : sharp en `optionalDependencies` — si absent, les jobs image échouent explicitement (jamais simulés) ; le parseur EXIF et le stockage restent 100 % fonctionnels sans sharp.

## 3. Garde-fous moteur

`limitInputPixels` (16k×16k), entrée job ≤ 100 Mo, timeout 30 s, annulation coopérative, aucune exécution de commande depuis une recette (ops whitelistées, bornes validées), originaux jamais modifiés (dérivés uniquement).
