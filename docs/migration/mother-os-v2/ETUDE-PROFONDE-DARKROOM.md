# Étude profonde — Mother Darkroom (laboratoire argentique)

Date : 2026-11-30. Mode PLAN. Branche `research/mother-v2-vision`.

## Objectif
Chaîne argentique numérique : inversion de négatifs (scans de films), découpage de pellicules (séries d'images → séquences), support du demi-format **Olympus Pen** (cadrage 18×24, cadences), correction colorimétrique argentique (courbes par couche, balance des blancs « lumière du jour/tungstène », grain), planches-contact, procédés alternatifs (cyanotype, Vandyke, gomme bichromatée, sel d'argent — simulations non destructives), export haute qualité.

## Choix techniques
- **Inversion négatif** : courbe par canal (RVB) + niveau de noir/blanc, appliqués comme recette non destructive (Libvips + lcms2, voir Photo Lab).
- **Découpage pellicule** : détection des perforations (OpenCV optionnel ou seuillage Libvips) → proposition de cadres, validation humaine par planche-contact.
- **Olympus Pen** : gabarits de cadrage 18×24, mode « demi-format » (2 images par vue 24×36), assemblage côte à côte.
- **Correction couleur argentique** : profils ICC de pellicules (Kodak/Ilford/Fuji scannés) chargés dans lcms2 ; presets « C-41 », « E-6 », « N&B » (émulation grain + courbe caractéristique).
- **Procédés alternatifs** : recettes paramétriques (cyanotype = courbe bleue + contraste ; Vandyke = sépia profond + viirage) appliquées en dérivé, jamais sur l'original.
- **Planches-contact** : grille de miniatures avec numéros de vue, sélection multiple → série.

## Contrats V05
Réutilise `AssetStore`, `DerivativeJob` (recette nommée + paramètres + hash), `ContactSheet` (vue), permissions `darkroom-read`, `darkroom-write`. Tout traitement = dérivé ; l'original scanné reste immuable.

## Risques
- Qualité de l'inversion très dépendante du scan (exposition, profil de scan) : prévoir calibration (mire IT8) et presets par scanner.
- Détection auto des cadres : faux positifs possibles → toujours validation humaine.
- Licences : mêmes que Photo Lab.
