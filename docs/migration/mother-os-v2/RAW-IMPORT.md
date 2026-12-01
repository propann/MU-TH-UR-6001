# RAW-IMPORT — Import photographique (V15)

Date : 2026-12-01. Aucun fichier personnel utilisé (tests synthétiques uniquement).

## Formats et prise en charge réelle

| Format | Détection (octets magiques) | EXIF | Décodage pixels local |
|---|---|---|---|
| JPEG | FF D8 | oui | oui (sharp) |
| PNG | 89 50 4E 47 | non (pas d'EXIF standard) | oui |
| WebP | RIFF/WEBP | oui (EXIF chunk) | oui |
| TIFF | II*/MM* | oui | oui |
| DNG | TIFF + tag DNGVersion | oui | **non** (LibRaw requis) |
| Canon CR2 | TIFF + marqueur CR\x02\x00 | oui | **non** (LibRaw requis) |
| Olympus ORF | IIRO/M MOR | oui | **non** (LibRaw requis) |

## Flux d'import (non destructif)

1. Réception bytes → `detectFormat` (le contenu décide, jamais l'extension).
2. Dédup : id = SHA256(bytes) ; si déjà présent, aucun nouvel original (réponse `deduplicated: true`).
3. EXIF extrait (parseur pur TIFF/IFD) → `AssetDescriptor.metadata.exif`.
4. Original stocké immuable dans l'Asset Store (`photos/<projet>/<nom>`), provenance = appareil EXIF.
5. Jobs disponibles : metadata-extract, thumbnail, preview, image-export, contact-sheet.

## API

- `POST /api/photos/import` (individuel), `POST /api/photos/import/batch` (lot, séquentiel pour dédup sûre)
- `GET /api/photos?project=&tag=&format=`, `GET /api/photos/:id`, `GET /api/photos/:id/recipe`
- `POST /api/photos/:id/recipe`, `POST /api/photos/:id/job {type, recipe?}`
- `GET /api/photos/:id/derivatives[/<hash.ext>]`, `GET /api/photos/verify`, `GET /api/photos/health`

## Limites

- Taille import ≤ 25 Mo (Asset Store) ; job ≤ 100 Mo.
- RAW : métadonnées oui, pixels non (LibRaw à packager en V15+ pour raw-develop).
- Fichiers de test : synthétiques uniquement ; les futurs tests RAW devront utiliser des fichiers sous licence compatible.
