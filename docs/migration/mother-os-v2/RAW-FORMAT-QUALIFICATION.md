# RAW-FORMAT-QUALIFICATION (V16 LOT 1 — 2026-12-01)

Fixtures pleine taille sous licence compatible, téléchargées et vérifiées par SHA256 (`tests/fixtures/raw-full/fetch.sh`, manifest dans MANIFEST.md). Jamais un en-tête seul présenté comme un support complet.

## Résultats réels (libraw-wasm 1.6.0, Node 22)

| Format | Fichier | Dimensions | Métadonnées | Décodage réel | Capteur 16 bits | Temps develop(8) | Original intact |
|---|---|---|---|---|---|---|---|
| CR2 | Canon EOS 5D Mark II (26,3 Mo) | 5634×3752 | ✅ ExifTool | ✅ | ✅ max 14338 | 7,5 s | ✅ SHA256 |
| CR2 | Canon EOS 5D S (67,1 Mo) | 8736×5856 | ✅ | ✅ | ✅ max 15383 | 19,2 s | ✅ |
| CR3 | Canon EOS M50 ×2 | 6024×4020 | ✅ | ✅ | ✅ max 16383 | ~6,3 s | ✅ |
| ORF | Olympus E-M5 | 4640×3472 | ✅ | ✅ | ✅ max 4095 | 5,5 s | ✅ |
| DNG | fixture embarqué | 3474×2314 | ✅ | ✅ | mosaïque lue | 1,8 s | ✅ |
| TIFF 16 bits | généré (writeTiff16) | variable | ✅ | ✅ | ✅ | — | ✅ |

Dématriçage, balance des blancs caméra, exposition : appliqués par LibRaw (dcraw_process côté natif / develop côté wasm) — vérifiés visuellement et numériquement (niveaux de sortie, histogrammes).

## Natif vs WASM (mêmes fichiers)

| Fichier | LibRaw natif 0.21 (open+unpack+dcraw_process) | libraw-wasm develop(8) | RSS natif |
|---|---|---|---|
| 5D Mark II CR2 | **1454 ms** | 7504 ms | 257 Mo |
| M50 CR3 | **866 ms** | 6348 ms | 290 Mo |
| E-M5 ORF | **1216 ms** | 5483 ms | 203 Mo |

**Conclusion** : le WASM décode réellement (dimensions et profondeur identiques) mais est ~5–7× plus lent. Pour la distribution, embarquer le binaire LibRaw natif quand disponible ; le WASM reste le fallback sans compilation.

## Non qualifié

- ORF E-M5 **Mark II** spécifiquement (fixture E-M5 Mark I qualifiée ; le format ORF est le même).
- Correction de perspective, courbes libres, développement couleur pro (masque orange = expérimental).
