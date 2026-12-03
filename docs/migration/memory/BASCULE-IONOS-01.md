# BASCULE-IONOS-01 — Procédure de bascule du coffre canonique vers Mother Cloud

Date : 2026-12-03. Branche : `feat/memory-migration-01`. Mission : MEMORY-MIGRATION-02 (LOT 8).
**Aucune modification IONOS effectuée pendant la mission** — ce document est la procédure à exécuter
après validation opérateur finale.

## 0. Prérequis (vérifiés en recette)

- Coffre candidat qualifié : 861 fichiers, manifeste SHA256, 0 perte vs source, pièces jointes intactes,
  69 Google Docs exportés en Markdown (manifeste `manifest-exports-gdocs.json`), MDF 1.0 appliqué
  (réversible via `.mdf-backup/` + `.mdf-journal.json`).
- Tests : 20/20 recette DocumentStore/VaultManager/FTS5 sur le candidat ; 7/7 tests mother-memory
  (dont restauration corbeille corrigée) ; recette navigateur Edge headless OK.
- Sauvegardes : historique locale vérifiée (856/856 sha256), restauration testée.

## 1. Sauvegarde avant bascule

1. `mother-vault` actuel : snapshot restic (`restic backup /data` profil `backup`) + `check --read-data-subset=1/10` + snapshot VPS IONOS hebdo.
2. Stockage DocumentStore actuel (`mother-state` / `<controlHome>/docs` des postes) : copie à froid (jamais de synchro à chaud d'une SQLite active).
3. Inventaire des documents Cloud existants : export du listing + sha256 de référence.

## 2. Import sans écrasement

- Copier le coffre candidat dans un **nouveau** volume (`mother-vault-v2`), jamais en écrasant `mother-vault`.
- Import par copie de fichiers (pas de synchro Drive directe) ; vérification : manifeste sha256 du candidat == manifeste du volume importé.
- Conflits : aucun écrasement — la détection se fait par hash (baseSha256) côté DocumentStore.

## 3. Montage en écriture limité

- Retirer `:ro` **uniquement** sur mother-core : `mother-vault:/vault` (les autres conteneurs restent `ro`).
- `SUPERIA_DOCS_ROOT=/vault` sur mother-core (compatible : DocumentStore V08 = racine unique, écriture atomique, conflits, corbeille, versions).
- Accès : gateway Caddy (basic auth → phase 2 sessions signées), aucun port publié, allowlist Host, WireGuard pour les postes.
- Permissions minimales : conteneur `USER node`, volume en écriture pour core seul, `mother-state` séparé.

## 4. Reconstruction et vérification

1. Redémarrer mother-core ; rescan `/api/vaults/memory/scan`.
2. Reconstruire les index : FTS5 (`MarkdownIndex.refresh`) et embeddings locaux (Ollama loopback) — tous deux reconstruisibles, jamais source de vérité.
3. Vérifier les API : `/healthz`, `/api/docs/tree`, `/api/docs/file`, `/api/docs/search`, `/api/docs/versions`, trash/restore.
4. Recette navigateur (Edge/Chromium) via la gateway : navigation, lecture, recherche.

## 5. Sauvegardes post-bascule (3 emplacements)

1. **Cloud** : restic chiffré sur `mother-vault-v2` (rétention 7j/4sem/6mois, check partiel) + snapshots VPS.
2. **Beta** : copie locale versionnée vérifiée (sha256), script `sauvegarder-coffre-local.sh` (rclone, refuse d'écraser).
3. **Google Drive** : sauvegarde externe **chiffrée** (rclone `crypt`) — à valider avant tout envoi.

## 6. Rollback

1. Repointer `mother-vault` vers l'ancien volume (ou restaurer depuis restic vers un volume neuf).
2. Remonter `:ro`, redémarrer mother-core, rescan, vérifier sha256 du manifeste de référence.
3. Le coffre candidat reste intact localement ; rollback = retour à l'état ante, aucune perte.

## 7. Points d'attention

- Ne jamais publier Ollama (11434 loopback uniquement), ni Core 3210/3230, ni les commandes de trading.
- `.versions/` et `.trash/` restent côté client ; le canon ne contient que les contenus validés.
- Figer un manifeste de départ à la bascule (la synchro Drive peut encore ajouter des fichiers d'ici là).
