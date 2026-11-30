# VAULT-AUDIT — Audit des coffres Obsidian (ThinkPad, lecture seule)

Date : 2026-11-30. Branche : `feat/mother-v2-first-contact`. Mode : lecture seule, aucun montage effectué, aucune modification de fichier.

## 1. Objectif

Identifier le véritable coffre Obsidian de référence (version la plus récente et la plus complète sur Google Drive) avant tout montage en lecture seule dans Mother. Ne pas se fier arbitrairement à `/home/azoth/GoogleDrive/SuperIA-Vault` sans vérification.

## 2. Méthode et commandes exécutées

- `mount | grep -i google` → deux montages FUSE rclone : `gdrive{yr5yp}` sur `/home/azoth/GoogleDrive/SuperIA-Vault` et `gdrive{aaI0I}` sur `/home/azoth/GoogleDrive/SuperIA-Inbox`.
- `rclone lsd gdrive:` → liste de la racine Drive distante.
- Recherches récursives distantes (`rclone lsf/lsl gdrive:...`) pour `.obsidian`, `*vault*`, `*coffre*`, `*Sauvegarde*`, `*Backup*`.
- `find /home/azoth -xdev -name .obsidian -type d -not -path '*/GoogleDrive/*'` → recherche locale hors montage FUSE.
- Statistiques via `rclone lsf/lsl/size gdrive:SuperIA-Vault` et `find ... -printf` sur le montage local.

## 3. Tableau comparatif des candidats

| Candidat | Chemin | `.obsidian` | Notes .md | Pièces jointes/autres | Taille | Dernière modif. significative | État |
|---|---|---|---|---|---|---|---|
| **SuperIA-Vault (Drive)** | `/home/azoth/GoogleDrive/SuperIA-Vault` (= `gdrive:SuperIA-Vault`) | OUI (31 fichiers) | 428 | 415 | ~33,9 MiB (843 objets) | 2026-11-30 07:59 (workspace.json), note .md du 2026-11-30, RSS user-state 2026-11-30 07:40 | **Coffre unique, actif, synchronisé** |
| SuperIA-Inbox (Drive) | `/home/azoth/GoogleDrive/SuperIA-Inbox` | non | — | — | — | — | Boîte de réception séparée (AZOTH_INBOX_PATH), pas un coffre |
| mother-lab/vault | `/home/azoth/mother-lab/vault` | non | — | — | — | — | Dépôt de développement (AGENTS.md, components/), pas un coffre |
| hyp | `/home/azoth/hyp` | non | notes diverses | — | — | 2026-11-16 | Notes personnelles sans structure Obsidian |
| Inbox local | `/home/azoth/Inbox` | non | notes à plat | — | — | — | Inbox brut, pas un coffre |
| mother-backups | `/home/azoth/mother-backups` | non | — | diffs/patches de code | — | 2026-11-29 | Sauvegardes de code (RC4, plugins), pas un coffre documentaire |
| Cache rclone | `~/.cache/rclone/vfs/gdrive{yr5yp}/...` | (cache) | — | — | — | — | Cache VFS du même remote, pas un second coffre |

Aucun autre répertoire `.obsidian` n'existe ni sur la racine Drive distante (recherche récursive), ni en local hors montage FUSE.

## 4. Vérification des marqueurs du coffre retenu

Présents dans `SuperIA-Vault` :

- **Mother OS** : `Doc principale/Atlas du savoir/00 - Atlas general Mother.md`, `04 - Architecture commune Git Drive Mother.md`, `Doc principale/AZOTH Knowledge Base/Mother - ...`, `Ordres-Mission-IA/`, `Projets/Super IA — incident du 24-11-2026.md`, `Accueil SuperIA.md`, `Reprise SuperIA et état du système.md`.
- **Quant / Freqtrade** : dossier `Trading/` (8 fichiers : stratégies quantitatives, inventaire des dépôts Git, pipeline de validation Quant Rack).
- **Sonic / Strudel** : dossier `Strudel/` (113 fichiers : PASSATION-IA-NATIVE-V4, SONIC-LAB-ETAT-ET-ROADMAP-2026-11-27, recettes, morceaux).
- **Formation TSSR** : 311 fichiers, TP du jour (TP 23 — Serveur Debian 13, 2026-11-30).
- **Veille technologique** : `.rss-dashboard-data/` (102 objets, `data.json` 2026-11-29 19:23, `user-state.json` 2026-11-30 07:40), `📥 Veille RSS — import.opml`, `Veille/rss-config-optimisee-20261128.json`.
- **Projets GitHub** : `Trading/Inventaire complet des stratégies Git — Dépôts, Sources & Pistes Externes.md.docx`, `Projets/`.
- **Divers** : `Journal/`, `Inbox/` (21), `Doc principale/` (182), `Templates/`, canvas et bases.

## 5. État de synchronisation Google Drive

Les mtimes locaux (montage FUSE) correspondent exactement aux mtimes distants (API rclone) sur les fichiers témoins vérifiés (`.obsidian/workspace.json` 2026-11-30 07:59:55, `.rss-dashboard-data/user-state.json` 2026-11-30 07:40:44, dernières notes TSSR du 2026-11-30). **Conclusion : le montage local est à jour avec le remote `gdrive:SuperIA-Vault`.** Aucune seconde copie distante, aucune sauvegarde distante concurrente.

## 6. Recommandation

**Coffre de référence retenu : `/home/azoth/GoogleDrive/SuperIA-Vault` (remote `gdrive:SuperIA-Vault`)** — seul coffre Obsidian existant, le plus récent (activité aujourd'hui 2026-11-30) et le plus complet (428 notes, veille RSS à jour, tous les marqueurs Mother/Quant/Sonic/TSSR/Veille/Projets).

Le montage en lecture seule dans Mother (recette 3220 puis instance 3230) sera effectué **après validation opérateur de ce chemin**, conformément à l'ordre de mission. Aucun fichier ne sera supprimé, modifié ou fusionné.

## 7. Incertitudes

- La recherche récursive distante de `.obsidian` a été bornée par des timeouts ; elle a cependant couvert l'ensemble des dossiers racine un par un. Un coffre enfoui dans un sous-dossier non listé resterait théoriquement possible, mais aucun indicateur (nom, contenu) n'en signale l'existence.
- L'état de synchronisation a été vérifié par échantillonnage de mtimes, pas par `rclone check` complet (trop coûteux en temps sur 843 objets via FUSE).
