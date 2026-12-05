# MOTHER CREATIVE LAB (V17)

Espace **CREATIVE → Creative Lab** dans Mother Desktop. Projets multimédias reliant Asset Store, Photo Lab, Darkroom, Sonic et le coffre documentaire — sans jamais dupliquer ni modifier les originaux.

## Fonctionnel (qualifié 2026-12-01)

- **Projets** (LOT 1) : manifeste compatible V05B (`schemaVersion 1`, assets, recipes, recipeHash) étendu — items typés (photo, dérivé, pellicule, dessin, note, PDF, son, Strudel, référence, composition), arborescence logique virtuelle (dossiers), anti-doublon, historique borné (500 entrées), persistance JSON atomique sérialisée. Identifiants Asset Store partout.
- **Composition graphique** (LOT 2) : formats A4/A3/personnalisé, portrait/paysage, calques image/texte/forme, opacité, ordre z, rotation, grille, annuler (pile 50), rendu PNG réel (SVG + sharp), export PNG. Format de document : JSON ouvert versionné.
- **Photobook** (LOT 3) : couverture, pages (pleine page / 2 images / texte), sélection des photos du projet, légendes, réorganisation, **export PDF réel** via impression navigateur (Chromium). Aperçu HTML fidèle à l'impression.
- **Sonic ↔ photo** (LOT 4) : pattern Strudel + série d'images + BPM associés au projet ; lecture synchronisée (changement d'image toutes les 600 ms) avec le moteur dans l'iframe `/sonic`. **Aucun export vidéo/audio annoncé** (moteur réel inexistant).
- **IA créative locale** (LOT 5) : bouton « ✎ légende IA » → modèle Ollama local, suggestion affichée et **validée par l'utilisateur** (presse-papiers). Jamais de modification automatique, jamais de transmission externe.
- **RAW natif prioritaire** (LOT 6) : `MOTHER_LIBRAW_BIN` → helper natif `tools/libraw-ppm.cpp` (PPM P6), sinon repli libraw-wasm ; champ `engine` rapporté. Vérifié : natif 1711 ms vs wasm 5483 ms sur ORF E-M5.

## Qualification

- 402/402 tests (5 nouveaux creative-lab : store/CRUD/historique/persistance, SVG calques, rendu PNG réel, photobook HTML, service + intégrité SHA256 original).
- Recette API 3220 : **9/9 PASS**. Recette Chromium UI 3220 : **13/13 PASS**.
- 3230 mis à jour (7 sauvegardes `.bak-*`, index coffre 719 fichiers préservé).

## Non fait / expérimental
- Redo non implémenté (undo seul) — non annoncé. Courbes libres et correction de perspective toujours absentes (non annoncées). Masque orange = expérimental. E-M5 Mark II ORF : non testé spécifiquement (pas de fixture CC pleine taille) ; famille ORF prouvée (E-M5, OM-5 II CC0).
