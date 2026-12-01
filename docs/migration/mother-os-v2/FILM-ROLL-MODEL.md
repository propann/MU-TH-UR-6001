# FILM-ROLL-MODEL (V16)

Modèle de pellicule (`src/darkroom/filmroll.ts`), persisté en JSON sérialisé sous `<home>/darkroom/rolls.json` (écritures atomiques tmp+rename, file d'attente anti-course).

## FilmRoll

| Champ | Description |
|---|---|
| `id` | UUID unique |
| `label` | nom lisible |
| `camera`, `lens` | appareil, objectif |
| `emulsion`, `iso`, `date` | émulsion, sensibilité, date |
| `developer`, `devTimeMin`, `devTempC` | chimie de développement |
| `format` | `"24x36"` plein format ou `"18x24"` demi-format (Olympus Pen FT) |
| `notes` | texte libre |
| `views[]` | vues de la pellicule |

## FilmView

`id`, `index`, `number` ("1", "1A"/"1B" demi-format ou continu), `assetId` (original dans l'Asset Store), `frame` (rectangle relatif 0..1 du cadre détecté/manuel, ou null), `rotation` (0/90/180/270), `recipe` (NegativeRecipe non destructif), `note`.

## NegativeRecipe

`invert`, `blackPoint` (0–49 %), `whitePoint` (51–100 %), `contrast` (-100..100), `density` (-100..100), `gamma` (0.2–3), `grayscale`, `colorMask` (expérimental), `maskSample` (zone de base du film).

Règle d'or : l'original de l'Asset Store n'est jamais modifié ; toute recette produit un dérivé.
