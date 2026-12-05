# CREATIVE-FOUNDATION — fondation créative Mother OS V2 (V05B)

Date : 2026-11-30. Branche `feat/mother-v2-creative-foundation` (depuis `f521214` + docs `2948e88` récupérées sans écraser V05).

## Finalité (validée)
Environnement personnel de connaissance, création et ingénierie. Obsidian → remplacé progressivement par Mother Memory (V08, pas de duplication) ; bridge conservé pour la transition ; **Drive = référence des notes uniquement pendant la transition**, puis Mother autonome. V14 = Asset Store, V15 = Photo Lab, V16 = Darkroom, V17 = Creative Lab (roadmap harmonisée : ROADMAP-MOTHER-V2.md, MISSIONS-VIBE.md, ARCHITECTURE-CIBLE.md, AGENTS.md).

## Apports V05B
- **Contrats communs** (`src/creative/contracts.ts`) : AssetStore, AssetDescriptor, DocumentStore, SearchIndex, DerivativeJob, ProvenanceRecord, CreativeRecipe, ProjectManifest — originaux immuables, IDs SHA256, recettes versionnées, dérivés régénérables, permissions lecture/import/transformation/export distinctes.
- **Registre** : état `planned` + 5 modules futurs déclarés (asset-store, mother-memory, photo-lab, darkroom, creative-lab), exposés dans `/api/modules` sans fonctionnalités fictives.
- **Recettes photo** (`src/creative/photo-recipe.ts` + PHOTO-RECIPE-SPEC.md) : JSON déclaratif versionné, allowlist d'opérations déterministes et bornées, hash de recette, **aucun JavaScript exécuté** ; DSL facultatif futur compilant vers ce JSON ; interactions Photo×Sonic prévues en V17.

## Qualification
Build TS PASS ; suite **314/314** (312 préservés + 2 nouveaux contrats/recettes) ; migration 2/2 ; Go OK ; `git diff --check` OK. Aucune lecture de photos personnelles, aucune migration de données, aucune dépendance photo installée, aucun déploiement.

## Limites
Contrats seuls : aucun stockage/implémentation de service (V14+). Les permissions sont déclarées mais pas encore appliquées route par route (V14/V07).
