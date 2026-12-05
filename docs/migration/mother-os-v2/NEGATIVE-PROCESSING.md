# NEGATIVE-PROCESSING (V16)

Chaîne de traitement appliquée aux dérivés uniquement (`src/darkroom/negative.ts`) :

1. **Recadrage** relatif (cadre) puis **rotation**.
2. **N&B** (grayscale) si demandé.
3. **Inversion** (négatif → positif).
4. **Niveaux** : [point noir %, point blanc %] → [0, 1] via `linear(a, b)`.
5. **Contraste** : pente autour de 0,5.
6. **Densité** : multiplication globale.
7. **Gamma**.
8. **Masque orange (EXPÉRIMENTAL, couleur uniquement)** : échantillonnage RGB de la base du film (`maskSample`, défaut coin 10 %), puis multiplication canal par canal normalisée (255/moyenne). Approximation honnêtement signalée — jamais présentée comme un développement couleur professionnel.

Outils : `detectFrames` (projection de luminance, lissage, seuils, écart mini → cadres relatifs), `luminanceHistogram` (32 bins), `sampleRegion`.

Non implémenté (non annoncé) : courbes libres, correction de perspective, débruitage avancé.
