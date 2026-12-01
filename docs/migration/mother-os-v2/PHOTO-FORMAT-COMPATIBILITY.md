# PHOTO-FORMAT-COMPATIBILITY — V15B LOT 2 (mesuré, pas supposé)

Date : 2026-12-01. Fixtures : suite exiftool t/images (free for any use) + détection par octets magiques.

| Format | Détection | EXIF (parseur pur) | Aperçu embarqué | Pixels via LibRaw | Développement complet | Note |
|---|---|---|---|---|---|---|
| JPEG | oui | oui | — | n/a (raster) | via sharp | |
| PNG / WebP | oui | oui/non | — | n/a | via sharp | |
| TIFF 8/16 bits | oui | oui | — | oui (DNG.dng 8×8, ExifTool.tif) | oui | |
| DNG | oui (DNGVersion) | oui | oui | **oui réel** (3474×2314) | **oui** | test raw-engine |
| Canon CR2 | oui (marqueur CR) | oui | oui | fixture exiftool sans données capteur ; CR2 pleine taille CC à ajouter en CI | — | détection + EXIF qualifiés |
| Canon CR3 | oui (ftyp crx) | oui | oui | structure réelle (6288×4056) | — | idem |
| Olympus ORF | oui (IIRO) | oui | oui | fixture pleine taille à ajouter (pixls.us CC) | — | détection + EXIF qualifiés |
| Nikon NEF | oui (TIFF) | oui | oui | **oui réel** (3039×2014) | **oui** | test raw-engine |
| Panasonic RW2 | oui (IIU\0) | oui | oui | **oui réel** (3664×2754) | **oui** | test raw-engine |

Distinction maintenue : reconnu ≠ métadonnées ≠ aperçu ≠ décodé ≠ dév complet. Jamais de JPEG embarqué vendu comme RAW.
