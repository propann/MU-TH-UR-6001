# Rapport V08B — Vault Connect (LOT 1)

- **Base** : `feat/mother-v2-vault-connect` depuis `f141bb3` (V09 incluse). Mode BUILD CONTRÔLÉ.
- **Portée** : LOT 1 uniquement ; arrêt pour revue avant LOT 2–4.

## Livré

- **`VaultManager`** (`src/web/vault-manager.ts`) : coffres montables, persistance `vaults.json` (0600), **lecture seule par défaut**, `memory` read-write, double montage → 409, unmount de memory → 403. Index de balayage dans `<SUPERIA_HOME>/vault-index/` — **jamais dans le coffre monté**.
- **`DocumentStore.openReadOnly`** : aucun répertoire créé dans un coffre monté.
- **API** : `/api/vaults` (liste, mount, unmount, scan) + paramètre `vault` sur toutes les routes `/api/docs/*` + `/api/docs/attachment` (MIME, 20 Mo, anti-traversée/symlink) + `/api/docs/backlinks`. Écritures → 403 en read-only.
- **UI** (`Memory.tsx`) : sélecteur de coffre, badge lecture seule, panneau de montage, backlinks, images/PDF en aperçu, écritures désactivées.

## Tests (coffre synthétique, `tests/vault-connect.test.mjs`)

2 tests, 338/338 PASS au total : montage RO, lecture/frontmatter/tags/wikilinks, backlinks après scan, pièces jointes (PNG/PDF), 403 traversée et écritures, **hashes des originaux identiques après montage+scan**, aucun `.meta` créé dans le coffre, détection de modification externe au 2ᵉ scan, montage read-write explicite autorisé, racines invalides → 404.

## Recette

- Instance 3220 actualisée ; coffre synthétique `/tmp/mother-v2-recette/coffre-synth` monté en read-only.
- Recette Chromium (`vault-smoke.mjs`, copié dans le dépôt) **ALL PASS** : sélection du coffre, badge lecture seule, ouverture de note avec backlinks, bouton Enregistrer désactivé, image relative résolue via `/api/docs/attachment`. Capture `v08b-vault-connect.png`.
- Suite : 338/338, browser-smoke ALL PASS, migration OK, Go OK, `git diff --check` OK.

## Non fait (volontairement)

Aucun montage du véritable coffre personnel (attente autorisation opérateur, en lecture seule), aucune duplication de fichiers, aucune modification des originaux, aucun déploiement, LOT 2–4 non démarrés.

## Prochaine étape proposée

Après revue : monter le vrai coffre en **lecture seule** sur la recette, scan initial, revue des backlinks/attachments, puis import à blanc (`obsidian-inventory.mjs`) avant toute copie.
