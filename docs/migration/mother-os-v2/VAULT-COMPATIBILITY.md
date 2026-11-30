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

`GET /api/vaults` (disponibilité réelle, nb de fichiers indexés, `scannedAt`, `defaultVault`) · `POST /api/vaults/mount` · `POST /api/vaults/unmount` · `POST /api/vaults/default {id}` · `POST /api/vaults/:id/scan` · `/api/docs/*?vault=<id>` (tree, file, search, attachment, backlinks, recent ; écritures réservées au mode read-write).

## Gestion des montages externes (rclone FUSE / Google Drive)

- **Disponibilité réelle** : `GET /api/vaults` sonde la racine (`stat`) — un montage FUSE mort est signalé `available: false` ; il n'est **jamais** confondu avec un coffre vide (le cache d'index local est conservé et affiché).
- **Panne réseau** : `POST /api/vaults/:id/scan` répond **503** et ne touche pas à l'index si la racine est illisible — aucune suppression massive de l'index.
- **Index local indépendant** : `<SUPERIA_HOME>/vault-index/<id>.json` (0600), hors du coffre ; balayage incrémental (mtime/taille) avec détection des changements externes ; liens/backlinks reconstruits à chaque scan.
- **Coffre par défaut** : persisté dans `vaults.json` (`{vaults, defaultVault}`), appliqué une fois au chargement de l'espace Memory.
- **Documents récents** d'un coffre monté : calculés depuis l'index local (mtime), jamais d'écriture de `.meta` dans le coffre.
- **Aucune seconde synchronisation** Google Drive n'est créée par Mother.

## Veille RSS (import lecture seule)

`POST /api/watch/import/vault-rss {vault}` : lit `.rss-dashboard-data/data.json` (repli : `📥 Veille RSS — import.opml` à la racine) dans le coffre monté, importe url/titre/dossier→catégorie dans Mother Watch. Les originaux ne sont jamais modifiés. 100 flux / 15 catégories importés depuis SuperIA-Vault le 2026-11-30.

## Interface

Espace **Memory** de Mother Desktop : sélecteur de coffre, badges « lecture seule » / « montage disponible ou indisponible », compteur de fichiers indexés + date de dernière indexation, boutons « Définir par défaut » et « Réindexer », panneau de montage (chemin + nom + mode), boutons d'écriture désactivés en read-only, backlinks sous l'éditeur, images/PDF en aperçu.

## Prochaine étape (après autorisation opérateur)

Monter le véritable coffre en **lecture seule**, lancer un scan initial, revue des backlinks/pièces jointes, puis import à blanc via `obsidian-inventory.mjs` avant toute copie.
