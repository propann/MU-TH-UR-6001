# MOTHER-PHOTO-LAB — V15 livrée (branche feat/mother-v2-photo-lab)

Date : 2026-12-01. Base : `feat/mother-v2-asset-store` @ c42a5a5.

## 1. Architecture

```
PhotoLabSpace (Desktop) ──► /api/photos/* ──► PhotoService ──► AssetService (V14) ──► LocalSsdBackend (originaux SHA256)
                                                    │                                   (dérivés: thumbnail/preview/export/planches)
                                                    ├── formats.ts (octets magiques : jpeg/png/webp/tiff/cr2/orf/dng)
                                                    ├── exif.ts (EXIF TIFF/IFD pur TS)
                                                    └── worker.ts + engine.ts (sharp/libvips, optionnel)
```

- **LOT 0 audit Asset Store** : 4 tests ajoutés + **bug de concurrence corrigé** (tmp unique, lock de persistance). 11/11.
- **LOT 1 moteurs** : sharp/libvips testé réellement (mesures dans PHOTO-PROCESSING-ENGINE.md) ; LibRaw absent → raw indisponible explicitement.
- **LOT 2 import** : individuel + lot, détection réelle du format, dédup SHA256, EXIF stocké dans le descripteur, originaux immuables. Formats cibles validés par octets magiques (CR2/ORF/DNG reconnus comme RAW non décodables localement).
- **LOT 3 worker** : jobs réels `metadata-extract`, `thumbnail`, `preview`, `image-export`, `contact-sheet` ; `raw-develop` refusé explicitement (LibRaw). Timeout 30 s, entrée ≤ 100 Mo, borne 16k×16k, pas d'exécution de commandes depuis une recette.
- **LOT 4 interface** : espace Photo Lab (filtres/projets | zone centrale zoom Molette | histogramme + réglages | pellicule), barre haute (import, aperçu, comparaison, export, plein écran), navigation clavier ←/→/+/−/f/Échap, note ★, favori. Recette Chromium **8/8 PASS**.
- **LOT 5 non destructif** : luminosité/contraste/saturation/rotation via recettes versionnées (op `saturation` ajouté aux contrats V05B) ; aperçu = dérivé réel ; original vérifié intact (SHA256 avant/après) ; annuler/réinitialiser dans l'UI.
- **LOT 6 export** : JPEG/PNG/WebP, dimensions personnalisées, qualité, planche-contact, lot (batch import) ; dérivés avec provenance (recipeHash). TIFF export : non qualifié ici (documenté).
- **LOT 7** : FILM-DARKROOM-PREP.md (modèle FilmRoll, procédés, règle de probité sur l'inversion couleur).
- **LOT 8 distribué** : voir PHOTO-PROCESSING-ENGINE.md + roadmap RC5 — le moteur tourne 100 % local d'abord ; répartition ThinkPad/Xeon/RTX/Pi/Cloud à mesurer en RC5 (le GPU n'accélère pas automatiquement libvips CPU).

## 2. Qualification

- Tests : 7 photo-lab + 4 audit + 381/381 PASS au total (370 préservés).
- API live 3220 : import, 5 jobs done, raw-develop refusé, recette enregistrée, export PNG avec réglages, verify originaux 2/2.
- UI Chromium : 8/8 PASS.
- Perf : thumbnail 19 ms / preview 66 ms / export 220 ms sur 6000×4000, heap ~7 Mo.

## 3. Limites honnêtes

- Décodage RAW (CR2/ORF/DNG pixels) indisponible sans LibRaw ; EXIF oui, pixels non.
- Pas de courbes/netteté/highlights/shadows implémentés (restent `planned` dans les contrats) — LOT 5 partiel : luminosité, contraste, saturation, rotation, N&B (grayscale), inversion (negate), recadrage (crop), resize, filigrane, balance colorimétrique par canal.
- Aucune photo personnelle testée (fichiers synthétiques uniquement).
