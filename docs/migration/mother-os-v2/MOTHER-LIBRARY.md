# MOTHER LIBRARY — explorateur de ressources (LOT 6)

Date : 2026-11-30. Commit `2f96772`.

## API

`GET /api/vaults/:id/library` → ressources non-Markdown du coffre, calculées depuis **l'index local** (aucun parcours FUSE) : `{ path, folder, ext, size, mtime, kind }` avec kind ∈ image, pdf, audio, video, dessin, archive, document, données, autre. Les `.excalidraw.md` et `.canvas` sont classés `dessin`.

## UI (espace Library de Mother Desktop)

Grille avec miniatures (images servies via `/api/docs/attachment`, lecture seule), filtres par type, recherche par nom, favoris (état de lecture partagé avec Reader), panneau d'aperçu (image/PDF intégré), ouverture des dessins dans Memory/Canvas.

## Résultat sur le coffre réel (SuperIA-Vault)

**267 ressources** : 193 images, 45 documents (docx…), 14 dessins (7 `.canvas` + 10 `.excalidraw.md` — 3 en doublon exact), 6 données, 3 archives, 5 autres, 1 PDF.

## Règles

- Aucune duplication automatique des fichiers ; miniatures/index côté Mother (home de contrôle), jamais dans le coffre.
- Contrats Asset Store V05B réutilisés pour les futures évolutions (Photo Lab V15 : miniatures, métadonnées, dérivés).
