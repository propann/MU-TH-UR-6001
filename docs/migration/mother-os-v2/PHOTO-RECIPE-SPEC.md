# PHOTO-RECIPE-SPEC — recettes photographiques déclaratives (V05B, Phase C)

Date : 2026-11-30. Branche `feat/mother-v2-creative-foundation`. Spécification + validateur (`src/creative/photo-recipe.ts`). Aucune exécution de recette dans cette mission.

## Format
JSON déclaratif versionné (`schemaVersion: 1`, `name`, `version` semver, `ops[]`, `presets?`). Validé par `validateRecipe()` — **allowlist fermée d'opérations, paramètres numériques bornés, aucune exécution de JavaScript** (ni `eval`, ni `Function` ; test de non-régression sur le source compilé).

## Opérations (déterministes)
`resize` (w/h 1–32768, fit cover/contain/inside), `crop` (0–32768), `rotate` (−360..360), `grayscale`, `brightness`/`contrast` (0..2), `negate` (inversion négatif, Darkroom), `colorBalance` (−1..1 par canal), `iccp` (profil ICC local nommé), `watermark` (texte ≤ 200), `export` (jpeg/png/webp, qualité 1–100).

## Propriétés
- **Reproductibilité** : `recipeHash()` = SHA256 du JSON validé ; mêmes entrées + même recette = même sortie.
- **Presets** : dictionnaire nommé de paramètres réutilisables.
- **Lot** : une recette s'applique à N assets via `DerivativeJob` (file bornée, workers, reprise).
- **DSL facultatif futur** : une syntaxe expressive (ex. `resize 800 -> crop 1:1 -> export jpeg 90`) compilera **uniquement** vers ce JSON validé — jamais l'inverse, jamais d'exécution directe.

## Interactions futures Photo Lab × Sonic Studio
Une recette peut embarquer une étape `sonic` (référence de partition Strudel + tempo/palette dérivés de l'image) : la partition reste éditable dans Sonic ; le rendu audio reste local (MIDI/export hors recette, jamais exécuté dans le processus photo). Contrats : `CreativeRecipe` étendu en V17, moteur Sonic servi hors Obsidian (FIX-07).

## Limites
- Pas d'opérations réseau, pas de code, pas d'accès fichier arbitraire (chemins d'assets résolus via AssetStore uniquement).
