# PHOTO-RECIPE — Recettes photo non destructives (V15)

Date : 2026-12-01. Les recettes sont du **JSON déclaratif versionné, schéma validé** — aucune exécution de code (ni eval ni Function ni commande shell).

## Contrat (V05B, étendu V15)

```json
{ "schemaVersion": 1, "name": "image-export", "version": "1.0.0",
  "ops": [ {"op":"resize","width":1600,"fit":"inside"},
           {"op":"brightness","factor":1.2},
           {"op":"contrast","factor":1.1},
           {"op":"saturation","factor":0.8},
           {"op":"export","format":"jpeg","quality":85} ] }
```

Ops supportées et bornes (validées serveur) : resize (≤20000 px), crop, rotate (±360°), grayscale, brightness/contrast/saturation (0..2), negate (inversion N&B), colorBalance (−1..1 par canal), iccp (profil nommé, local), watermark (texte ≤ 200 car), export (jpeg/png/webp, qualité 1..100). Toute op inconnue ou hors bornes → refus.

## Sémantique

- Une recette attachée à une photo est stockée dans ses métadonnées **versionnées** (historique conservé).
- L'application produit toujours un **dérivé** (`derivatives/<assetId>/<recipeHash>.<ext>`) : l'original SHA256 n'est jamais modifié.
- `recipeHash` = SHA256 du JSON normalisé → dérivé régénérable et vérifiable.
- Le moteur est sharp/libvips (CPU) ; le GPU n'est pas supposé accélérer.

## Non implémentés (restent explicitement indisponibles)

courbes, netteté, hautes lumières/ombres séparées, raw-develop (LibRaw), recadrage libre avec poignées (crop existe en coordonnées).
