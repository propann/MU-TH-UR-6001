# Compatibilité coffres — Vault Connect (V08B)

Mother Memory peut afficher un coffre Markdown existant (ex. coffre Obsidian) **sans le modifier** et sans dépendre de l'application Obsidian.

## Principes

- **Montage explicite** : chaque racine est autorisée individuellement via `POST /api/vaults/mount {path, name?, mode?}` (loopback uniquement). Persistance dans `<SUPERIA_HOME>/vaults.json` (0600).
- **Lecture seule par défaut** : `mode: "read-only"` ; toute écriture (POST/PUT/delete/rename/restore/draft) → **403**. Le coffre `memory` (racine V08) reste read-write. Un montage read-write est possible mais explicite.
- **Originaux jamais modifiés** : le balayage/index (liens, backlinks, changements) est stocké dans `<SUPERIA_HOME>/vault-index/`, jamais dans le coffre monté (ouverture `DocumentStore.openReadOnly` : aucun répertoire créé). Vérifié par test : hashes identiques avant/après montage + scan.
- **Aucune duplication automatique** des fichiers.

## Compatibilité Obsidian sans Obsidian

- Dossiers, notes `.md`, frontmatter YAML (clés simples), tags `#tag` et `tags:`.
- Wikilinks `[[Note]]` / `[[Note|alias]]` / `[[dossier/Note]]` : navigation cliquable + **backlinks** (`GET /api/docs/backlinks?vault=&path=`).
- Pièces jointes : images (`![alt](...)` rendues en `<img>`), PDF et autres via `GET /api/docs/attachment?vault=&path=` (MIME par extension, plafond 20 Mo, anti-traversée/symlink).
- Liens relatifs résolus depuis le dossier de la note.

## Indexation incrémentale et changements externes

`POST /api/vaults/:id/scan` : balayage incrémental (mtime/taille), rapporte `added/modified/removed`, reconstruit liens et backlinks. Testé : modification externe détectée au second scan.

## API

`GET /api/vaults` · `POST /api/vaults/mount` · `POST /api/vaults/unmount` · `POST /api/vaults/:id/scan` · `/api/docs/*?vault=<id>` (tree, file, search, attachment, backlinks ; écritures réservées au mode read-write).

## Interface

Espace **Memory** de Mother Desktop : sélecteur de coffre, badge « lecture seule », panneau de montage (chemin + nom + mode), boutons d'écriture désactivés en read-only, backlinks sous l'éditeur, images/PDF en aperçu.

## Prochaine étape (après autorisation opérateur)

Monter le véritable coffre en **lecture seule**, lancer un scan initial, revue des backlinks/pièces jointes, puis import à blanc via `obsidian-inventory.mjs` avant toute copie.
