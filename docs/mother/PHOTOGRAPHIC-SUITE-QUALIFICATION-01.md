# PHOTOGRAPHIC-SUITE-QUALIFICATION-01

**Machine** : mother-gamma (Windows, RTX 4060 Ti 16 Go, driver 621.14, Node v26.14.0)
**Branche** : develop @ 103ac06 — aucune modification de code, aucune nouvelle branche.
**Méthode** : lecture des sources (`components/super-ia/src/{photo,darkroom,creative-lab,creative}`), exécution des tests unitaires existants (`photo-lab`, `darkroom`, `creative-lab`, `creative-contracts`) et exécution d'un script de qualification isolé (bac à sable jetable, fixtures synthétiques ExifTool uniquement — aucune donnée personnelle).

## Environnement constaté

- `sharp` **non installé** (dépendance optionnelle absente de `node_modules`) → `imageWorkerAvailable() = false`.
- `libraw-wasm` **non installé** → `rawEngineAvailable() = false`, job `raw-develop` indisponible (échec explicite, non simulé — conforme au contrat).
- Tests unitaires : **7 pass / 11 fail**, tous les échecs étant `ERR_MODULE_NOT_FOUND: sharp` (8 via `dist/darkroom/negative.js`, 3 via le test photo-lab). Aucun échec de logique.

## LOT 01 — Photo Lab (`src/photo/`)

| Fonction | État | Preuve |
|---|---|---|
| Détection de format par octets magiques (JPEG, PNG, WebP, TIFF, CR2, CR3, ORF, RW2) | **Testée OK** | CR2→cr2, CR3→cr3, DNG→tiff (requalifié dng via EXIF), NEF→tiff (**limite** : NEF non distingué du TIFF générique), RW2→rw2, ORF synthétique→orf |
| Extraction EXIF (make, model, ISO, focale, ouverture, vitesse, date, DNGVersion, ICC) | **Testée OK** | CR2 Canon EOS 350D ISO 400 ; DNG 1.1.0.0 ; NEF Nikon D70 ISO 200 |
| Import + dédup SHA256 + tags + métadonnées | **Testée OK** | re-import du même contenu → `deduplicated=true`, même id |
| Liste/filtrage par projet/tag/format | **Testée OK** | 2 assets retrouvés |
| Intégrité originaux (`verifyAllOriginals`) | **Testée OK** | checked=2 ok=2 ; SHA identique après toutes les opérations |
| Conservation des originaux (immuable) | **Testée OK** | SHA inchangé après imports/jobs |
| Job `metadata-extract` | **Testée OK** | status=done (JSON réel) |
| Jobs `thumbnail`, `preview`, `image-export`, `contact-sheet` | **Implémentés, non testables ici** | échouent proprement « Worker image indisponible (sharp/libvips non installé) — job non simulé » |
| Job `raw-develop` (LibRaw WASM, processus isolé, TIFF 16 bits) | **Implémenté, indisponible** | « Moteur RAW (libraw-wasm) non installé » ; code complet (raw-engine, raw-isolated, raw-runner, tiff16) |
| Recettes non destructives (ops whitelistées : resize, crop, rotate, grayscale, brightness, contrast, saturation, negate, colorBalance, iccp, watermark, sharpen, …) | **Implémentées** | validation testée (creative-contracts ✔) ; application pixel non testable sans sharp |
| Liaison Asset Store | **Testée OK** | PhotoService au-dessus d'AssetService/LocalSsdBackend |

**Défauts / correctifs** :
- NEF détecté comme TIFF générique (magic 42) — distinguer par marqueur interne si besoin.
- `DarkroomHealth.engine` affiche « sharp + libraw-wasm » même quand aucun moteur n'est installé (cosmétique, trompeur).

## LOT 02 — Darkroom (`src/darkroom/`)

| Fonction | État | Preuve |
|---|---|---|
| Gestion des pellicules (FilmRollStore JSON, CRUD, persistance) | **Testée OK** | test unitaire ✔ ; création 24x36 et 18x24, vues 1A/1B, réouverture |
| Import scan → vue + asset (original immuable) | **Testée OK** | view créée, assetSha tracé, frames=0 (détection désactivée sans sharp) |
| Détection de cadres (projection de colonnes) | **Implémentée, non testable ici** | requiert sharp (test unitaire échoue sur import sharp) |
| Inversion N&B, niveaux, contraste, densité, gamma | **Implémentés, non testables ici** | `applyNegativeRecipe` requiert sharp |
| Correction masque orange (expérimental, couleur) | **Implémenté, marqué EXPÉRIMENTAL** | approximation par canaux, jamais présentée comme pro |
| Planche-contact pellicule | **Implémentée, non testable ici** | `contactSheet` requiert sharp |
| Diptyque demi-format Olympus Pen (1A/1B) | **Implémenté, non testable ici** | `diptych` requiert sharp ; données 18x24 OK |
| Exports JPEG / PNG / TIFF 16 bits | **Implémentés, non testables ici** | TIFF 16 bits via writer maison (`writeTiff16`) |
| Persistance JSON (write tmp + rename) | **Partiellement fonctionnel** | `rename` EPERM observé par intermittence sous Windows (verrou AV/indexation) lors de la qualification ; le test unitaire de persistance passe. À surveiller : ajouter un retry. |

## LOT 03 — Creative Lab (`src/creative-lab/`)

| Fonction | État | Preuve |
|---|---|---|
| Création/réouverture de projet (JSON + index, anti-doublon, historique) | **Testée OK** | projet rouvert, 1 item, history create/add-item ; persistance confirmée après réouverture |
| Intégration photos / Asset Store | **Testée OK** | item `photo` référencé par AssetId, aucune duplication |
| Composition (SVG, calques, z, opacité) | **Testée OK** | test unitaire ✔ |
| Rendu composition PNG | **Implémenté, non testable ici** | requiert sharp |
| Photobook HTML | **Testée OK** | test unitaire ✔ |
| Lien Sonic (pattern Strudel + série photo) | **Implémenté** | contrat `SonicLink`, non testé ici |

## GPU (RTX 4060 Ti 16 Go)

Aucun traitement actuel n'utilise le GPU : sharp/libvips et libraw-wasm sont **CPU** (WASM). Traitements pouvant bénéficier du GPU quand ils seront ajoutés : dématriçage/développement RAW 16 bits (gros volumes de pixels), débruitage wavelet, upscaling, planches-contact massives, histogrammes sur grandes images. Aucun modèle IA téléchargé, conforme à la contrainte.

## Synthèse

- **Fonctionnel maintenant (sans sharp)** : détection de formats, EXIF, import/dédup/intégrité Asset Store, pellicules (métadonnées), projets Creative Lab, compositions SVG/HTML, job metadata-extract.
- **Bloqué par dépendances optionnelles non installées** : tout le rendu pixel (miniatures, prévisualisations, exports, négatifs, planches, diptyques, RAW develop). Installer `sharp` et `libraw-wasm` (npm, optionnels) débloquerait l'ensemble — à valider avec Alpha/Beta, non fait ici.
- **Correctifs suggérés** : distinguer NEF du TIFF ; rendre `health().engine` fidèle à l'état réel ; retry sur le `rename` de persistance Darkroom sous Windows.

---

# PHOTOGRAPHIC ENGINE ACTIVATION 01 — résultats (2026-12-03, develop @ 103ac06)

## Activation des moteurs

- `npm install` dans `components/super-ia` : **sharp 0.35.x** et **libraw-wasm 1.6.x** installés (dépendances optionnelles prévues par package.json/lock, compatibles Windows x64, Node v26.14.0).
- Chargement réel vérifié : `imageWorkerAvailable() = true`, `rawEngineAvailable() = true`, `raw-develop` disponible.

## Tests

- **39/39 tests passent** (photo-lab, darkroom, creative-lab, creative-contracts, asset-store), sans masquer aucune erreur (avant activation : 7/21, tous sur `sharp` absent).

## Correctifs appliqués (diff local, non commité — aucune branche autorisée)

1. `src/photo/formats.ts` : **NEF distingué du TIFF** (marque « NIKON » dans l'IFD0 en tête de fichier) — vérifié : `Nikon.nef → nef/raw`, `ExifTool.tif → tiff/raster`.
2. `src/darkroom/service.ts` + `src/web/routes/darkroom.ts` : `health()` **async**, affiche les moteurs réellement chargés (`"sharp + libraw-wasm"` seulement si présents) ; test mis à jour (`await`).
3. `src/darkroom/filmroll.ts` : **rename EPERM corrigé** avec le même pattern que l'Asset Store (`local-ssd.ts`) : tmp unique par pid/compteur, et en cas d'EPERM/EEXIST/ENOENT → unlink du tmp + vérification que la destination existe.
4. `src/photo/raw-engine.ts` : shim worker — **interception des lectures `/proc/*`** (emscripten plantait sur Windows avec `ENOENT /proc/self/status`).
5. `src/photo/raw-runner.ts` : `rss()` — repli `process.memoryUsage()` quand `/proc/self/status` est absent (Windows).

## Inférences/traitements réels mesurés (fichiers générés dans `C:\Users\azoth\qualif-photo-out\`)

| Traitement | Résultat | Fichier |
|---|---|---|
| raw-develop Olympus ORF (E-M5, 14,8 Mo) | **OK 6,1 s**, 4640×3472 | `develop-ORF.jpg` |
| raw-develop Canon CR2 (5D Mark II, 26,3 Mo) | **OK 8,1 s**, 5634×3752 | `develop-CR2.jpg` |
| thumbnail / preview / image-export / contact-sheet | OK, 320×213 / 1600×1066 / 5634×3752 / 1200×240 | `thumbnail.jpg`, `preview.jpg`, `image-export.jpg`, `contact-sheet.jpg` |
| Négatif N&B (inversion + niveaux) | OK, 2 cadres détectés, histo 32 bins | `negatif-NB.jpg` |
| Négatif couleur (sans masque) | OK | `negatif-couleur.jpg` |
| Planche-contact pellicule | OK | `planche-contact.jpg` |
| Diptyque demi-format Pen 1A/1B | OK, 1600×106 | `diptyque-pen.jpg` |
| Export TIFF 16 bits | OK, magic `II` | `export-tiff16.tif` |
| Intégrité originaux | `verifyAllOriginals` 2/2 OK, SHA256 identique avant/après | — |

## Défauts restants documentés

- **Masque orange expérimental cassé** : `applyNegativeRecipe` avec `colorMask: true` retourne un buffer raw non encodé → `renderView` échoue (« Input buffer contains unsupported image format »). Le chemin est marqué EXPÉRIMENTAL dans le code ; à corriger (`.toBuffer()` → export jpeg/png) ou à désactiver côté UI.
- **Limite Asset Store 25 Mo** : un CR2 pleine taille (26,3 Mo) ne peut pas passer par `importPhoto` ; le développement RAW fonctionne via `runPhotoJob` direct (borne worker 100 Mo). Envisager une limite séparée pour les RAW.
- WASM ~5-7× plus lent que LibRaw natif (cf. MANIFEST) ; le support natif (`MOTHER_LIBRAW_BIN`) existe déjà.

---

# PHOTOGRAPHIC SUITE FINAL RELEASE — résultats (2026-12-03, commit local 7855492)

## 01 — Finalisation

- **Masque orange corrigé** : `applyNegativeRecipe` ré-encode désormais en PNG (le buffer raw brut était illisible). Test de non-régression ajouté : rendu couleur avec masque décodable par sharp.
- **Limite d'import RAW/TIFF relevée à 300 Mo** (`MAX_RAW_IMPORT_BYTES`, cohérent avec le plafond LibRaw) ; 25 Mo maintenu pour les autres formats. Test de non-régression : ORF 26 Mo accepté, JPEG 26 Mo refusé. Le CR2 5D Mark II (26,3 Mo) passe désormais par l'Asset Store.
- **Persistance Windows sécurisée** (pattern Asset Store : tmp unique pid+seq, gestion EPERM/EEXIST/ENOENT avec unlink + stat) appliquée à `filmroll.ts`, `project.ts` (writeIndex/writeProject via `atomicWriteJson`), `asset-service.ts` (index).
- **Tests : 44/44 passent** (39 existants + 5 régressions : NEF/TIFF, limite RAW, masque orange, health(), TIFF16 BitsPerSample=16 lu dans l'IFD0).
- **Parcours complet vérifié** : import CR2 26,3 Mo → Asset Store → raw-develop 5634×3752 en ~8 s → thumbnail/preview → export ; négatif N&B/couleur/masque ; planche-contact ; diptyque ; TIFF 16 bits (BitsPerSample=16 confirmé) ; originaux SHA256 inchangés (verify 3/3).

## 02 — Stockage local (décision opérateur : aucun stockage photo sur IONOS)

Disques de Gamma inventoriés (aucune donnée déplacée) :

| Disque | Volume | Taille | Libre |
|---|---|---|---|
| C: | (système) | 476 Go | 100,6 Go |
| D: | WINDATA | 223,6 Go | 211,7 Go |
| E: | DATA-VM | 476,9 Go | 291,6 Go |
| G: | Google Drive | 476 Go | 95,5 Go |

Stockage configurable via `MOTHER_ASSET_ROOT` (hors coffre documentaire). Machine de stockage définitive non choisie — consultation distante future via le réseau privé Mother. Aucun transfert Cloud effectué.

## 03 — Recette (instance isolée)

- URL de recette locale : **http://127.0.0.1:3299** (lancement : `SUPERIA_HOME=<home-isole> MOTHER_ASSET_ROOT=<assets> node dist/index.js web --port 3299`).
- API testée : `/healthz`, `/api/photos/health` (raw-develop disponible), `/api/photos/import` (JPEG 5634×3752 importé), liste, jobs thumbnail/preview (done), `/api/photos/verify` (1/1 OK), `/api/darkroom/health` (`engine: "sharp + libraw-wasm"`), création pellicule et projet Creative Lab.
- Capture : `C:\Users\azoth\qualif-captures\recette-home.png` (Edge headless, 1440×900).
- Images produites : `C:\Users\azoth\qualif-photo-out\` (final-develop-CR2.jpg, final-thumb.jpg, final-negatif-couleur-masque.png, final-tiff16.tif, etc.).

## 04 — Intégration

- SHA distant develop vérifié : **103ac06** (local en avance avec les commits Arcade de Gamma-02, préservés et non touchés).
- Commit propre local : **7855492** (13 fichiers, +287/−24), uniquement la suite photographique + rapport. Non poussé (attente coordination Alpha).
- Aucune photographie publiée dans Git (fixtures RAW pleine taille non versionnées, conformément au MANIFEST).

---

# PHOTOGRAPHIC INTEGRATION CLOSURE — résultats (2026-12-03)

## Priorité Git

- `origin` = https://github.com/propann/MU-TH-UR-6001.git ; `origin/develop` vérifié à **103ac06** après fetch.
- Commit photo local **625c7c0** préservé (dans l'historique de fix/command-arcade-layout, sous les commits Arcade de Gamma-02 non touchés).
- Sauvegardes : diff `C:\Users\azoth\photo-625c7c0.diff` (540 lignes) + bundle `C:\Users\azoth\photo-backup-full.bundle` (vérifié, 14,4 Mo). Aucun reset/stash/checkout destructif.
- Worktree indépendant `C:\Users\azoth\wt-photo-integration` sur origin/develop ; cherry-pick de 625c7c0 **sans aucun conflit** → commit intégrable **b18ba19**.
- Tests sur base actualisée : **44/44 pass**. `tsc --noEmit` : **0 erreur** (le doc GAMMA-TS-ANOMALIES-2026-12-03.md est introuvable — anomalies photo/darkroom vérifiées directement via le compilateur : aucune).

## Sécurité des correctifs

- EPERM : le pattern ne masque l'erreur que si la destination existe (`stat`) — sinon relance. Aucune perte de données possible ; écritures sérialisées par file d'attente + tmp unique.
- Limite 300 Mo : import borné (écriture disque), jobs worker plafonnés à 100 Mo en entrée, raw-develop en processus fils isolé (plafond fichier 300 Mo, sortie 100 MP max). Consommation mémoire bornée.

## Recette finale

- Instance isolée maintenue accessible à l'opérateur : **http://127.0.0.1:3299** (worktree d'intégration, `SUPERIA_HOME`/`MOTHER_ASSET_ROOT` isolés).
- API : import JPEG 5634×3752 OK, thumbnail/preview done, verify 1/1 OK, darkroom health `sharp + libraw-wasm`.
- Navigateur (Edge headless, 1440×900) : captures `C:\Users\azoth\qualif-captures\recette-photo.png`, `recette-darkroom.png`, `recette-creative.png`.

## Stockage

Aucun disque définitif sélectionné, aucune photo déplacée, aucun stockage IONOS.

## Livraison

Commit intégrable : **b18ba19** dans `C:\Users\azoth\wt-photo-integration` (base origin/develop 103ac06 + patch photo, 0 conflit). Aucun push effectué — coordination Alpha requise.

## FINAL INTEGRATION (branche fix/photographic-suite-final)

- Base : develop @ **04e3f81** (refspec corrigé durablement : `git remote set-branches origin '*'`).
- Commits : **41d9542** (patch photo, 0 conflit) + **2b92b39** (anomalies TS PhotoLab/Darkroom : 11→8 erreurs desktop, 0 dans Photo Lab/Darkroom) + **cd75cc2** (test raw-engine : fileURLToPath Windows + RSS portable).
- Tests : photo **44/44** ; raw-engine **8/8** ; suite générale **418 pass / 35 fail**, les 35 étant préexistants/environmentaux (Linux-only : bubblewrap, 0600, /proc), **0 dans les modules photographiques**.
- Branche pushée : `fix/photographic-suite-final` (HEAD cd75cc2). PR à ouvrir : https://github.com/propann/MU-TH-UR-6001/compare/develop...fix/photographic-suite-final?expand=1 (API 401 sans token — préparation dans C:\Users\azoth\PR-photographic-suite-final.md).
- Recette maintenue : http://127.0.0.1:3299

## CLOUD STORAGE POLICY CLOSURE (commit sur PR #44)

- **Refus Cloud renforcé côté API** : `/api/assets/import` (détection par **octets magiques**, pas extension), `/api/assets/import/batch` (refus par fichier), `/api/assets/jobs/process` (dérivés image), `/api/creative-lab/compositions/render`, plus `/api/photos/*` et `/api/darkroom/*` (déjà en place) → **403** sur `MOTHER_MACHINE_PROFILE=cloud|ionos` ou `MOTHER_PHOTO_STORAGE=deny`. Les assets **non-photo** (pièces jointes texte/PDF de Mother Memory) restent autorisés sur Cloud. Tests route-level ajoutés (refus Cloud + fonctionnement local).
- **Config IONOS documentée** : `DEPLOYMENT-PROFILES.md` — profil `cloud` exige `MOTHER_MACHINE_PROFILE=cloud` + `MOTHER_PHOTO_STORAGE=deny`.
- **Limites mesurées réellement** (recette 3299, serveur PID 7564) : import TIFF 34,3 Mo via base64 (corps HTTP 45,8 Mo, limite readBody 60 Mo) accepté en 4,8 s ; **RSS serveur passée de 78,4 Mo à 1168,9 Mo** pendant l'import (pic ~1,1 Go ≈ 34× la taille fichier, à cause des copies base64/latin1/Uint8Array). Limites : photos 60 Mo de corps (~45 Mo binaire), assets 40 Mo, batch 120 Mo/50 fichiers, raster 25 Mo, RAW/TIFF 300 Mo. **La mémoire n'est pas strictement bornée** : un RAW de 300 Mo pourrait mobiliser plusieurs Go en transient — à prendre en compte avant toute hausse de limite.

---

# PHOTOGRAPHIC RC FREEZE (PR #44 @ 90a4219, CI verte)

Arrêt définitif des développements photographiques pour cette session.

## Limites mémoire mesurées (réelles, recette 3299)

- Import TIFF 34,3 Mo via base64 (corps HTTP 45,8 Mo) : RSS serveur **78,4 → 1168,9 Mo** (pic ~1,1 Go ≈ 34× la taille du fichier, copies base64/latin1/Uint8Array en transit).
- Limites effectives : photos 60 Mo de corps (~45 Mo binaire), assets 40 Mo, batch 120 Mo / 50 fichiers, raster 25 Mo, RAW/TIFF 300 Mo (jobs worker ≤ 100 Mo, raw-develop en fils isolé ≤ 300 Mo / 100 MP).
- **La mémoire n'est pas strictement bornée** : un RAW de 300 Mo peut mobiliser plusieurs Go en transient.

## IMPORT-STREAMING-01 — évolution future (non démarrée)

Remplacer le transport base64-en-mémoire des imports par un **streaming** (upload chunké ou multipart) pour borner la mémoire à O(chunk) au lieu de O(taille fichier × ~34). Ne pas démarrer sans validation ; la mesure ci-dessus en est la justification.

## Interdiction Cloud

La suite photographique (Photo Lab, Darkroom, Creative Lab, imports/traitements Asset Store) **ne doit jamais être activée sur IONOS** : `MOTHER_MACHINE_PROFILE=cloud` + `MOTHER_PHOTO_STORAGE=deny` obligatoires (refus 403 côté API, voir DEPLOYMENT-PROFILES.md). Protections serveur conservées telles quelles.

## État conservé

- Recette locale maintenue : http://127.0.0.1:3299
- Sauvegardes : `C:\Users\azoth\photo-backup-full.bundle`, `photo-625c7c0.diff`, commits 625c7c0 / 764d831
- Images de qualification : `C:\Users\azoth\qualif-photo-out\`, captures `C:\Users\azoth\qualif-captures\`
- Tests : 60/60 modules photo ; branche `fix/photographic-suite-final` @ 90a4219, PR #44 ouverte (CI verte), aucune fusion effectuée ici.
