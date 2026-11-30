# ROADMAP — Mother OS V2 (vision étendue, 2026-11-30)

Vision : environnement numérique personnel de travail, de connaissance et de création. Obsidian remplacé progressivement par Mother Memory ; son bridge reste disponible pour la transition. Fondation acquise (FIX-01..08, V05) : 312/312 tests, auth LAN, Tool Guard, Sonic V4, protections Quant/local-only intactes.

## Missions V14–V17 (à intégrer au tableau de bord)

| ID | Mission | Dépendances | Mode | Livrable |
|---|---|---|---|---|
| V14 | Mother Memory (app notes native) | V05 contrats, V07 cockpit | PLAN puis BUILD | ETUDE + prototype + import à blanc fixture |
| V15 | Mother Photo Lab | V05, V17 (Asset Store) contrats | PLAN puis BUILD | recette import RAW/EXIF/planches, non destructif |
| V16 | Mother Darkroom | V15 | PLAN puis BUILD | inversion négatifs, Pen demi-format, planches, procédés alternatifs (dérivés) |
| V17 | Asset Store | V05 | PLAN puis BUILD | originaux immuables, hash, versions, dérivés, provenance, sauvegardes chiffrées |
| (V18) | Creative Lab | V14–V17 | PLAN | recettes créatives reproductibles (photo×Strudel×visuels) |

## Ordre recommandé
V17 (Asset Store) en contrats d'abord, puis V14 (Memory), V15 (Photo Lab), V16 (Darkroom), V18 (Creative Lab). V07 cockpit sert d'hôte UI à toutes ces apps (endpoint `/api/modules` déjà en place).

## Contrats communs à définir dès V05
Étendre `Permission` et le registre de modules : `mother-memory`, `photo-lab`, `darkroom`, `creative-lab`, `asset-store` ; contrats `DocumentStore`, `SearchIndex`, `AssetStore`, `DerivativeJob`, `ProvenanceRecord`, `CreativeRecipe` (voir chaque étude). Règles : originaux jamais en Git, Drive autorité jusqu'à validation, inférence 100 % locale, auth/SSRF/Tool Guard inchangés.

## Jalons de validation
Chaque mission : PLAN (étude) → validation architecturale opérateur → BUILD sur branche dédiée → qualification (tests + recette physique) → revue. Aucun déploiement, aucune exposition Internet avant V12.
