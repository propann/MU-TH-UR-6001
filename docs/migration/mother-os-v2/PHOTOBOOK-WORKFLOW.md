# PHOTOBOOK-WORKFLOW (V17)

Creative Lab → onglet **Photobook**.

- Couverture (titre + texte + image optionnelle), pages numérotées.
- Layouts : pleine page, 2 images, texte. Photos = assets du projet (originaux Photo Lab/Darkroom, jamais modifiés).
- Légendes par page. Bouton « + photos du projet » pour remplir depuis les items.
- **Export PDF réel** : aperçu HTML paginé (A4 paysage, `page-break-after`) ouvert dans une fenêtre dédiée + `window.print()` → PDF produit par Chromium. Aucun faux export.
- Aperçu fidèle : mêmes règles CSS `@page` que l'impression.
