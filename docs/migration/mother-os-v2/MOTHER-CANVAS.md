# MOTHER CANVAS — atelier de dessin intégré (LOT 4)

Date : 2026-11-30. Branche `feat/mother-v2-knowledge-studio` (commit `2f96772`).

## Choix technique

- **Moteur SVG natif local** (pas de bibliothèque externe d'éditeur) : aucune ressource CDN, conforme CSP, fonctionne hors-ligne. Excalidraw n'est pas embarqué en éditeur (dépendance lourde) ; ses **fichiers sont lus nativement**.
- **lz-string 1.5.0 (MIT)** embarqué comme dépendance npm pour décompresser les blocs `compressed-json` des `.excalidraw.md` — vérifié sur les 10 vrais dessins du coffre (tous parsés).

## Fonctionnalités

- Toile SVG avec zoom/pan, dessin libre (crayon), rectangles, ellipses, flèches, texte, images (via pièces jointes du coffre).
- Annuler/rétablir, sauvegarde en JSON Canvas dans le coffre de travail (`memory`), export **SVG** et **PNG**.
- Liste des dessins du coffre réel ouvertes en **lecture seule** ; « Nouveau dessin » écrit uniquement dans le coffre de travail.

## Compatibilité (vérifiée sur le coffre réel)

| Format | Statut | Preuve |
|---|---|---|
| `.canvas` (JSON Canvas, 7 fichiers dont `Carte du guide TSSR.canvas` = 21 éléments) | ✅ parsé, rendu read-only | test unitaire + smoke |
| `.excalidraw.md` (10 fichiers TSSR, blocs `compressed-json`) | ✅ décompressé + parsé (dessins vides côté source) | test round-trip LZ + 10/10 parsés |
| Mermaid | ⏳ rendu dans Reader (blocs ```mermaid en code) — éditeur Mermaid à venir |
| Propriétés non reconnues | ✅ préservées dans `raw` | test unitaire |

**Les originaux Google Drive ne sont jamais modifiés** (montage lecture seule ; écritures uniquement dans le coffre `memory`).

## Limites connues

- Pas de calques/groupes avancés ni sélection multiple (sélection unitaire par outil).
- Les images Excalidraw embarquées (fichiers binaires) ne sont pas résolues (src vide) — à faire en V2.1.
