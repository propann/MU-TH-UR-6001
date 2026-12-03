# ASSET-STORE-RELEASE-01 — Rapport de livraison

- **Mission** : ASSET-STORE-RELEASE-01 (Mother Gamma, machine `mother-gamma` / Windows 11, MES 1.0)
- **Branche** : `feat/asset-store-release-01` (créée depuis `develop` @ e5109e9)
- **Objectif** : finaliser le module Asset Store existant (V14) en bibliothèque centrale de ressources créatives. Aucun nouveau module concurrent créé.

## LOT 0 — Continuité

- Ollama, Mother Link et le worker Gamma ne sont pas touchés par cette mission.
- Aucun changement des services IA, de Memory, de Sonic Studio ni de Mother Watch.
- Une seule branche de mission créée, conformément à la mission.

## LOT 1 — Audit de l'existant (réutilisé, non réécrit)

| Composant | Fichier | Rôle |
|---|---|---|
| Contrats V05B | `components/super-ia/src/creative/contracts.ts` | `AssetDescriptor`, `AssetStore`, `CreativeRecipe`, permissions `asset-*` |
| Moteur métier | `components/super-ia/src/creative/asset-service.ts` | `AssetService` (index JSON atomique, originaux immuables SHA256) |
| Backend local | `components/super-ia/src/creative/backends/local-ssd.ts` | `originals/<shard>/<sha256>`, `derivatives/<id>/<recipeHash>.<ext>`, écritures tmp+rename |
| API HTTP | `components/super-ia/src/web/routes/assets.ts` | `/api/assets/*` (loopback, comme `/api/vaults`) |
| UI Desktop | `apps/mother-desktop/src/AssetStore.tsx` (nouveau) + `App.tsx` | espace « Asset Store » |
| Tests | `components/super-ia/tests/asset-store.test.mjs` | 11 tests V14 + 6 tests RELEASE-01 |

## LOT 2 — Formats de ressources (stockage vs prévisualisation réelle)

Catégories dérivées du mime/extension à l'import (`categoryOf`) :

| Catégorie | Extensions | Prévisualisation réelle | Métadonnées techniques |
|---|---|---|---|
| Images | jpg, png, webp, gif, svg, bmp, avif, ico | image (navigateur) | dimensions PNG/GIF/WebP/JPEG (en-tête) |
| RAW | cr2, cr3, nef, arw, dng, orf, rw2, pef, raf | **non** (stockage seul) | aucune (worker V15 requis) |
| Audio | wav, flac, mp3, ogg, m4a, aac, opus | audio (navigateur) | WAV : canaux, sampleRate, durée (en-tête RIFF) |
| MIDI | mid, midi | **non** | aucune |
| Patterns | strudel, pattern | texte | aucune |
| Vidéos | mp4, webm, mov, mkv, avi | vidéo (navigateur) | aucune |
| Documents | md, txt, pdf, doc(x), csv, json, yaml | texte (md/txt/csv/json/yaml), sinon non | aucune |
| Archives | zip, tar, gz, 7z, rar | **non** | aucune |
| Autres | divers | **non** | aucune |

Règle respectée : aucun format n'est déclaré prévisualisable si le navigateur ne le rend pas nativement (`previewKindOf` retourne `null` pour RAW/MIDI/archives).

## LOT 3 — Fonctions essentielles (testées réellement)

- Import simple (`POST /api/assets/import`) et **multiple** (`POST /api/assets/import/batch`, max 50 fichiers, rapport ok/échec par fichier).
- Glisser-déposer + sélection multiple dans l'UI.
- **Déduplication par hash** : id = SHA256 du contenu, réimport = même id, un seul original (test concurrent 8 écritures → 1 original).
- Recherche lexicale (chemin, tags, projet, collections, métadonnées).
- Tags, projet, métadonnées versionnées (`/versions`).
- **Favoris** (`POST /{id}/favorite`), **collections** (`POST /{id}/collections`, max 16, normalisées).
- **Corbeille et restauration** : soft-delete (`POST|DELETE /{id}/trash`, `POST /{id}/restore`), original jamais supprimé du backend, restauration vérifiée par SHA256.
- **Téléchargement** (`GET /{id}/download`, `Content-Disposition`).
- Miniatures = contenu original rendu par le navigateur pour les images ; icône de catégorie sinon.
- Préécoute audio native (`<audio>`), prévisualisation vidéo et texte.
- Persistance après redémarrage : index JSON atomique (tmp unique + rename), test de réouverture OK.
- Limite d'import : 25 Mo/fichier (hérité V14).

## LOT 4 — Interface (identité Nostromo conservée)

`AssetStore.tsx` : vue grille/liste, navigation par catégorie avec compteurs, filtre collection/favoris/corbeille, recherche, tri (nom/taille/date), inspecteur (métadonnées techniques, tags, collections, favori, télécharger, corbeille/restaurer), indication « stockage seul » pour les formats non prévisualisables, indication du stockage utilisé (backend local SSD + volumétrie via `/api/assets/health`). Tokens et classes existants (`tokens.css`, `styles.css`), aucun système de thèmes.

## LOT 5 — Contrat d'utilisation par les autres modules (documentation, aucun module modifié)

Tous les modules consomment le même contrat HTTP loopback (authentifié comme les autres API Mother) :

| Module consommateur | Contrat |
|---|---|
| Sonic Studio | `GET /api/assets?category=audio,midi,pattern` + `GET /api/assets/{id}/content` pour samples/patterns ; `POST /api/assets/import` |
| Photo Lab | déjà consommateur : `GET /api/assets/{id}/content`, `POST /api/assets/import`, dérivés via recettes (`/{id}/derivatives`) |
| Darkroom | `GET /api/assets?category=raw` + `GET /api/assets/{id}/content` (originaux RAW immuables) |
| Creative Lab | `GET /api/assets?collection=…` + descripteurs complets (métadonnées, provenance) |
| Knowledge Studio | pièces jointes : `POST /api/assets/import` puis référence par `sha256` (jamais de chemin disque exposé) |

Règles : originaux jamais dans Git, adressés par SHA256 uniquement ; aucun chemin disque n'est exposé (les chemins logiques restent dans l'index) ; permissions `asset-read/import/transform/export` inchangées.

## LOT 6 — Stockage local et Cloud

- **Local Windows** : racine explicite `MOTHER_ASSET_ROOT` ou `<home>/assets-store`, hors du coffre documentaire. Chemins résolus (`resolve`), écritures atomiques, validation stricte des chemins logiques (anti-traversée) et des clés de dérivés.
- **Compatibilité Linux** : chemins `node:path`, aucun séparateur Windows codé en dur ; la CI Linux reste le juge (tests CI non exécutés ici, machine Windows).
- **Cloud** : aucun déploiement IONOS effectué. Le moteur métier ne dépend que de l'interface `StorageBackend` (`backends/types.ts`) : un backend Cloud persistant et authentifié se branche sans toucher à `asset-service.ts` (preuve : test « backend distant simulé »). Aucune IA sur IONOS. Manifeste de sauvegarde par empreintes (`GET /api/assets/backup/manifest`) prêt pour Restic.
- Intégrité SHA256 à l'écriture et à la vérification (`GET /{id}/verify`) ; aucun écrasement (contenu adressé par hash).

## LOT 7 — Qualification

- `npm run build` (super-ia) : OK.
- Build Desktop (`vite build`) : OK (297 kB JS).
- Tests ciblés : `asset-store.test.mjs` **16/17** — les 6 nouveaux tests RELEASE-01 passent ; le seul échec (« imports concurrents », `ENOTEMPTY` au nettoyage `rm`) **échoue aussi sur `develop` @ e5109e9 sans mes changements** (flake Windows de nettoyage de répertoire temporaire, préexistant).
- Tests voisins (`creative-contracts`, `photo-lab`, `darkroom`, `creative-lab`, `web`) : les échecs observés sont tous environnementaux et préexistants sur cette machine Windows : `sharp`/`libraw-wasm` non installés (optionalDependencies, scripts d'installation bloqués) et chemins/symlinks Windows (`EPERM` symlink, regex `\`). Aucun lié à cette mission.
- Recette navigateur (Chromium/Edge) : non exécutée dans cette session (pas de harness navigateur lancé ici) ; la vue compile et l'API est testée par les tests HTTP. **À faire par l'opérateur** : ouvrir Desktop → CREATIVE → Asset Store, importer 2-3 fichiers de test, vérifier grille/liste, recherche, favori, corbeille/restauration, téléchargement, prévisualisation image/audio.

## LOT 8 — Livraison

- Fichiers modifiés : `contracts.ts`, `asset-service.ts`, `routes/assets.ts`, `tests/asset-store.test.mjs`, `apps/mother-desktop/src/AssetStore.tsx` (nouveau), `apps/mother-desktop/src/App.tsx`.
- **SHA** : `94bd9db` (branche `feat/asset-store-release-01`, poussée sur origin).
- **PR** : `feat/asset-store-release-01` → `develop`. L'API/CLI GitHub n'est pas authentifiée sur cette machine (GH_TOKEN absent) : **lien de création transmis à Beta** — https://github.com/propann/MU-TH-UR-6001/pull/new/feat/asset-store-release-01
- Après fusion vérifiée : tag `archive/asset-store-release-01` puis suppression de la branche (validation opérateur requise).

## Limites connues

- Miniatures = original complet (pas de derived thumbnail sans worker image V15/sharp) : les gros fichiers image chargent en entier dans la grille.
- Métadonnées techniques limitées aux en-têtes PNG/GIF/WebP/JPEG/WAV ; EXIF/RAW = Photo Lab (V15) ; FLAC/MP3/MIDI sans durée extraite.
- Recherche lexicale uniquement (pas de FTS5 sémantique) — conforme au périmètre, aucun nouveau moteur.
- Pas de backend Cloud déployé (contrat prêt, déploiement coordonné par Beta).
- 1 test préexistant en échec environnemental (voir LOT 7).

## Procédure opérateur (démarrage/arrêt)

Le serveur SuperIA existant sert déjà `/api/assets` (loopback) ; aucune commande supplémentaire requise. Recette Desktop : `npm run dev` (ou build servi) dans `apps/mother-desktop`, espace **Asset Store**.
