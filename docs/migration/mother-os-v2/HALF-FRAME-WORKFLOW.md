# HALF-FRAME-WORKFLOW (V16 — Olympus Pen FT, 18×24)

- Pellicule au format `"18x24"` : chaque cadre 24×36 contient **deux vues** portrait (1A / 1B).
- Numérotation : `1A`, `1B`, `2A`, `2B`… ou continue au choix de l'opérateur.
- **Détection** : la détection de cadres trouve les cadres complets ; la séparation en deux vues se fait manuellement (sélection du cadre) ou en deux demi-cadres.
- **Diptyque** : `GET /api/darkroom/rolls/:id/diptych?a=<viewA>&b=<viewB>` — deux vues côte à côte, même hauteur.
- **Planche-contact** : `GET /api/darkroom/rolls/:id/contact-sheet?cols=6` — toute la pellicule en grille de vignettes.
- Orientation portrait : rotation 90° par vue (`PATCH .../views/:id {rotation}`).
