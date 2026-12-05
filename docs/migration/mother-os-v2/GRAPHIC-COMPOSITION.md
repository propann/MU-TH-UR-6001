# GRAPHIC-COMPOSITION (V17)

Atelier de composition dans Creative Lab → onglet **Composition**.

- **Page** : A4 portrait (2480×3508), A4 paysage (3508×2480), A3 paysage (4961×3508), dimensions personnalisées. Fond configurable.
- **Calques** : image (Asset Store, `/api/assets/:id/content`), texte (police monospace, couleur), forme (rect/ellipse/ligne, remplissage, contour). Chaque calque : visibilité, opacité 0..1, position/taille relatives 0..1, rotation, ordre z.
- **Grille** 10×10 affichable. **Annuler** : pile de 50 états (redo non implémenté, non annoncé).
- **Rendu** : SVG généré puis rasterisé par sharp (density 72 → 1 px SVG = 1 px) ; export PNG téléchargé. Le document reste un JSON ouvert versionné (`CompositionDoc`), éditable et versionnable hors UI.
- Modèles cibles : affiches, diptyques, triptyques, planches photo, pochettes d'album, pages de livre photo, moodboards.
