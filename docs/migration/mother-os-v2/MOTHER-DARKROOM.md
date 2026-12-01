# MOTHER DARKROOM (V16)

Laboratoire argentique intégré à Mother Desktop, sans Obsidian ni outil externe. Réutilise Asset Store (originaux immuables SHA256), Photo Lab (décodage RAW via libraw-wasm) et les recettes non destructives.

## Fonctionnel (qualifié 2026-12-01)

- **Pellicules** : id unique, appareil, objectif, émulsion, ISO, date, révélateur, temps/température, notes, format 24×36 ou 18×24 (demi-format), numéros de vue (1, 1A/1B…). Persistance JSON sérialisée (`darkroom/rolls.json`).
- **Numérisation** : import RAW/TIFF/JPEG (lot possible via Photo Lab), original conservé intact (SHA256 vérifié avant/après), détection des cadres par projection de luminance, recadrage manuel, rotation 90/180/270. Correction de perspective : non implémentée (déclarée absente).
- **Négatifs N&B** : inversion, point noir/blanc, contraste, densité, gamma, histogramme 32 bins, aperçu négatif/positif. Courbes : gamma uniquement (courbes libres non implémentées → non annoncées).
- **Négatifs couleur** : correction du masque orange **expérimentale** (échantillonnage de la base du film + inversion par canal). Ce n'est PAS un développement couleur professionnel — affiché comme expérimental dans l'UI.
- **Demi-format** : détection des cadres, séparation manuelle, numérotation 1A/1B, diptyques, planche-contact complète.
- **Exports** : JPEG, PNG, TIFF 16 bits (writer maison qualifié), planche-contact, diptyque, par vue. Recettes et provenance conservées par vue.

## API

`/api/darkroom/health` · `GET/POST /api/darkroom/rolls` · `GET/PATCH/DELETE /api/darkroom/rolls/:id` · `POST /rolls/:id/import` · `PATCH /rolls/:id/views/:id` · `GET .../render` · `GET .../histogram` · `GET .../export?format=jpeg|png|tiff` · `GET /rolls/:id/contact-sheet` · `GET /rolls/:id/diptych?a=&b=`

## UI

Espace **CREATIVE → Darkroom** : bibliothèque de pellicules (gauche), aperçu central, réglages + histogramme (droite), bande de vues (bas), barre d'import/export (haut). Fonctionnelle, pas une maquette.

## Qualification

- 397/397 tests (7 nouveaux darkroom : CRUD/persistance, inversion, niveaux, détection de cadres, recadrage/rotation, histogramme, service complet avec intégrité SHA256 de l'original).
- Recette API 3220 : 10/10 PASS. Recette Chromium UI 3220 : 9/9 PASS.
- Install 3230 : darkroom `active 0.1.0`, desktop 200, données et index coffre (719 fichiers) préservés à la mise à jour (5 sauvegardes `.bak-*`).
