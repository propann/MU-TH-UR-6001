# CREATIVE-PROJECT-MODEL (V17)

`src/creative-lab/project.ts` — persistance `<home>/creative-lab/projects/<id>.json` + index `projects.json` (écritures atomiques tmp+rename, file sérialisée anti-course).

## CreativeProject (compatible ProjectManifest V05B)

`schemaVersion: 1`, `id` (UUID), `name`, `kind` (generic/gallery/photobook/poster/moodboard/sonic-visual), `items[]`, `sonic?`, `recipes[]`, `recipeHash` (SHA256), `history[]` (500 max), `createdAt`, `updatedAt`.

## CreativeProjectItem

`id`, `kind` (photo | derivative | filmroll | drawing | note | pdf | sound | strudel | reference | composition), `ref` (AssetId | rollId | chemin coffre | URL | compositionId), `label`, `folder` (arborescence logique virtuelle), `addedAt`, `meta?`.

Règles : pas de doublon (kind+ref), pas de duplication des originaux, arborescence logique indépendante du stockage physique.

## SonicLink

`pattern` (code Strudel), `seriesAssetIds[]`, `bpm?`, `note?`.
