# Étude profonde — Mother Photo Lab (atelier photographique natif)

Date : 2026-11-30. Mode PLAN. Aucun code modifié. Branche `research/mother-v2-vision`.

## Objectif
Catalogue photo natif : import RAW, métadonnées EXIF, planches-contact, retouches **non destructives**, classement (flags/notes/étoiles), recherche visuelle locale, cartographie (GPS), export et portfolios.

## Pile technique étudiée

| Composant | Rôle | Licence | Portabilité | Perf attendue |
|---|---|---|---|---|
| LibRaw | décodage RAW | LGPL-2.1 / CDDL | C++, bindings node-rs ou CLI | bonne, lente sur gros RAW |
| ExifTool (Perl) | métadonnées EXIF/XMP/IPTC | GPL-1+/Artistic-2 | CLI embarqué | référence, lente en masse (batch) |
| Libvips | traitement image rapide (miniatures, filtres) | LGPL-2.1+ | C, bindings | excellente (streaming, faible mémoire) |
| OpenCV | vision (recherche par similarité, détection) | Apache-2.0 | C++/Python | bonne ; optionnel |
| Little CMS (lcms2) | gestion colorimétrique (profils ICC) | MIT | C | excellente, léger |
| GPhoto2 | import direct depuis appareil (PTP/USB) | LGPL-2+ | CLI/libusb | bonne sur Linux |
| WebGL/WebGPU | aperçu temps réel, filtres GPU | navigateur | navigateur | aperçu fluide ; WebGPU = futur, WebGL = base sûre |

## Choix proposés
- **Cœur** : Libvips pour miniatures/dérivés + lcms2 pour la colorimétrie + ExifTool (batch) pour les métadonnées + LibRaw (via CLI ou binding) pour les RAW. OpenCV optionnel pour la recherche par similarité (embeddings locaux CPU/GPU Ollama alternatif).
- **Non destructif** : originaux immuables (voir Asset Store), retouches = recettes (paramètres JSON versionnés) appliquées à la volée ; dérivés mis en cache.
- **Web** : aperçu WebGL (filtres simples) avec fallback Canvas 2D ; drag-drop import ; planches-contact en grille virtuelle.
- **Cartographie** : tuiles locales (pas de tuiles en ligne = pas de fuite de localisation) ou carte vectorielle locale simplifiée.
- **Sécurité** : aucune photo en Git ; métadonnées EXIF nettoyables à l'export (GPS optionnel) ; toutes les opérations locales ; endpoints sous auth existante.

## Contrats V05
`AssetStore` (voir Asset Store), `DerivativeJob` (recette + hash), `PhotoCatalog` (SQLite : chemins, EXIF, flags, notes), permissions `photo-read`, `photo-write`.

## Risques
- Licences LGPL (LibRaw/Libvips) : acceptables en linking dynamique ; documenter. GPL ExifTool : exécution CLI séparée (pas de linking) pour rester clean.
- RAW propriétaires (CR3 etc.) : support variable selon LibRaw.
- Perf : pipeline de miniatures asynchrone borné (workers), jamais de blocage UI.
