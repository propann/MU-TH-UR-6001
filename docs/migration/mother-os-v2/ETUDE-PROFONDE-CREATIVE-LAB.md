# Étude profonde — Creative Lab (création trans-média)

Date : 2026-11-30. Mode PLAN. Branche `research/mother-v2-vision`.

## Objectif
Faire dialoguer photographie (Photo Lab/Darkroom), musique (Sonic Native V4 / Strudel), traitement visuel et génération procédurale, pour produire des **éditions artistiques reproductibles et exportables**.

## Interactions étudiées
- **Photo ↔ musique** : une image (ou une série) génère une partition Strudel (métadonnées : luminosité moyenne → tempo, palette → accords) via le modèle local (jamais distant) ; la partition reste éditable dans Sonic.
- **Musique ↔ visuel** : le pattern Strudel pilote des visuels procéduraux (WebGL) — visuals réactifs (meter/events déjà exposés par le moteur Sonic via postMessage `sonic-v2`).
- **Génération procédurale** : visuels génératifs locaux (patterns procéduraux déterministes, seed fixe) — reproductibles par définition ; pas de modèle génératif distant (politique local-only).
- **Éditions artistiques** : « recettes créatives » = document versionné (JSON) liant assets (photo), partition (Strudel), visuels (paramètres), mise en page (portfolio PDF/print) → export reproductible (mêmes entrées = même sortie, hash de recette).

## Contrats V05
`CreativeRecipe` (id, version, entrées = AssetIds, traitements, sortie, hash), `RecipeRun` (exécution, journal, statut), événements SSE pour le suivi, permissions `creative-read`, `creative-write`. Réutilise Asset Store (assets immuables) + Sonic (`sonic-engine.html` embarquable hors Obsidian, FIX-07) + Photo Lab (dérivés).

## Risques
- Reproductibilité : exiger seed/paramètres figés + hash ; les modèles locaux sont non déterministes hors seed → la génération procédurale doit être déterministe, l'IA locale reste assistant (proposition), jamais source de vérité muette.
- Dérive de scope : le lab reste un orchestrateur de recettes, pas un nouvel éditeur monolithique.
