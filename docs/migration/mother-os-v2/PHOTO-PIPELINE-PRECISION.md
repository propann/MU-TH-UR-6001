# PHOTO-PIPELINE-PRECISION — V15B LOT 3/5

Date : 2026-12-01.

## Précision réelle constatée

- **Mosaïque capteur** : `rawImageData()` → Uint16Array (valeurs > 255 vérifiées en test) — 16 bits réels.
- **Développement (imageData)** : LibRaw produit du RGB **8 bits** dans ce binding (constaté :
  DNG 3474×2314 → 24 116 508 octets = w×h×3). La conversion 16→8 bits a lieu dans LibRaw.
- **Export TIFF 16 bits** : qualifié via writer maison non compressé (sharp ne préserve pas
  le 16 bits en sortie TIFF) — `writeTiff16`, testé (valeurs 40000/65535 relues).
- **Ordre des opérations** (recette) : stade RAW LibRaw (exposition EV → expShift=2^EV,
  température → userMul via approximation Kelvin Tanner-Helland, teinte, hautes lumières →
  expPreser/highlight, point noir → userBlack, débruitage → threshold wavelet) PUIS
  post-développement libvips (ombres → gamma doux documenté comme approximation, points
  noir/blanc → normalisation linéaire, netteté → sharpen, recadrage/rotation, N&B, export).
- L'original RAW reste immuable dans l'Asset Store (SHA256 vérifié avant/après en test).

## Colorimétrie

sRGB par défaut (output_color=1), Adobe RGB possible (2), profils ICC : libvips keepIccProfile
sur les dérivés, EXIF/GPS jamais copiés dans les dérivés. Avertissements de sous/surexposition
via histogramme RGB (UI + test). Aucune promesse de gestion colorimétrique "pro" sans tests ICC dédiés (V16+).
