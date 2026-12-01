# MOTHER-PHOTO-LAB-PREP — Préparation V15 (audit moteurs + plan d'import)

Date : 2026-12-01. Branche : `feat/mother-v2-asset-store`. **Préparation uniquement** — aucune photographie personnelle importée, aucun moteur installé.

## 1. Audit des moteurs photographiques (référence : ETUDE-PROFONDE-PHOTO-LAB.md, V05)

| Moteur | Rôle | Licence | Portabilité | Verdict pour V15 |
|---|---|---|---|---|
| **LibRaw** | décodage RAW (CR2/NEF/ARW/DNG…) | LGPL | C/C++, bindings node | **moteur RAW retenu** (hors processus, binaire local) |
| **ExifTool** (Perl) | métadonnées EXIF/XMP/IPTC complètes | GPL/Artistic | CLI très portable | **lecture métadonnées** retenue (jamais d'écriture destructrice) |
| **libvips** | tuiles, miniatures, resize rapides | LGPL | C, bindings node (sharp) | **miniatures/dérivés** retenu (sharp) |
| **OpenCV** | vision/analyse (recherche visuelle locale) | Apache-2.0 | lourd | optionnel, plus tard (V15+) |
| **Little CMS (lcms2)** | gestion couleur / profils ICC | MIT | C | via sharp/libvips, recettes `iccp` |
| **GPhoto2** | import direct APN/USB | GPL | Linux | optionnel, import câblé |
| WebGL/WebGPU | prévisualisation navigateur | — | navigateur | Reader/Library déjà OK |

Aucun de ces moteurs n'est installé pendant les tests ; aucun pilote ne touche de photographies personnelles.

## 2. Plan d'import (V15, build ultérieur)

1. **Import RAW non destructif** : copie des originaux dans l'Asset Store (id SHA256, immuable, jamais modifié) + sidecar XMP pour les réglages.
2. **EXIF** : lecture via ExifTool (JSON), stockée dans `AssetDescriptor.metadata` + index de recherche (APN, objectif, focale, ISO, GPS si présent).
3. **Planches-contact** : miniatures générées par dérivé (recette `resize` + `export webp`, via sharp/libvips) — cache régénérable, original intact.
4. **Recettes non destructives** : `CreativeRecipe` V05B (ops whitelistés : resize/crop/rotate/grayscale/brightness/contrast/negate/colorBalance/iccp/watermark/export) appliquées en dérivé uniquement ; `derivesFrom` + `recipeHash` tracent la provenance.
5. **Recherche visuelle locale** : descripteurs locaux (optionnel, 100 % local), jamais de cloud.

## 3. Contrats prêts (V05B + V14)

`AssetDescriptor.metadata` (EXIF), `provenance` (appareil/source), `derivesFrom`/`recipeHash`, jobs de dérivés dans l'Asset Store, permissions `photo-read/write` + `asset-transform`. Le backend local SSD V14 sert de stockage ; Mother Cloud (RC3) servira de backend distant via la même interface.

## 4. Garde-fous

Aucune photo personnelle dans les tests (fixtures synthétiques uniquement). Originaux jamais modifiés ni en Git. Traitement 100 % local. Aucun envoi vers un service externe.
