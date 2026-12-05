# COLOR-MANAGEMENT — Chaîne colorimétrique (V15)

Date : 2026-12-01.

## Chaîne retenue

```
RAW/JPEG original (Asset Store, immuable, profil ICC embarqué)
  → décodage sharp/libvips (sRGB par défaut, keepIccProfile sur les dérivés)
  → ops recette (modulate/linear/negate/grayscale, espaces sRGB)
  → export jpeg/png/webp (qualité réglable), profil ICC conservé, EXIF/GPS retirés des dérivés (confidentialité)
```

## Règles

- sRGB comme espace de travail unique en V15 (cohérent et testable) ; profils ICC nommés (`iccp`) réservés aux profils embarqués localement (lcms2 via libvips).
- Les dérivés ne contiennent **pas** les métadonnées EXIF (GPS inclus) ; l'original les conserve intact dans l'Asset Store.
- N&B = `grayscale` (luminanceRec709 libvips) ; inversion = `negate` (négatifs N&B uniquement en V15 — voir FILM-DARKROOM-PREP.md pour la probité sur la couleur).
- Cohérence : une recette = une chaîne déterministe, rejouable à l'identique (mêmes entrées → même sortie, vérifiable par hash).
