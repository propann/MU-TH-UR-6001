# VAULT DOCTOR — outil de diagnostic et plan de nettoyage (LOT 7)

Date : 2026-11-30. Commit `2f96772`. Coffre officiel : `/home/azoth/GoogleDrive/SuperIA-Vault` (rclone FUSE, `gdrive:SuperIA-Vault`).

## CLI

`node components/super-ia/scripts/vault-doctor.mjs <mode> --vault <chemin> [--out dir] [--manifest f] [--backup dir]`

| Mode | Effet | Protection |
|---|---|---|
| `audit` | inventaire JSON (fichiers, extensions, dossiers, doublons sha256, liens cassés, orphelines, PJ non référencées) | lecture seule |
| `report` | rapport Markdown (chemins, tailles, raisons — **aucun contenu de note**) | lecture seule |
| `plan` | classification KEEP / MIGRATE / ARCHIVE / CLEAN / REVIEW (`cleanup-plan.json`) | **strictement non destructif** |
| `backup` | copie + `backup-manifest.json` (sha256 de chaque fichier) | exige `--backup` hors coffre |
| `archive` / `clean` | déplace les éléments CLEAN/ARCHIVE désignés vers la sauvegarde | exige manifeste précis + sauvegarde vérifiée ; **refus si le montage FUSE est indisponible (rc=3) ou si un fichier a changé depuis la sauvegarde (rc=4, modification concurrente)** ; aucun fichier supprimé définitivement |
| `restore` | recopie depuis la sauvegarde | vérifie chaque empreinte ; refuse tout conflit |

## Recette sur coffre synthétique (tests automatisés)

`tests/vault-doctor.test.mjs` : audit (ancres `#`, blocs `^`, doublons, orphelines, PJ), plan non destructif, clean refusé sans sauvegarde, clean avec sauvegarde (déplacement, pas de suppression), refus sur modification concurrente, refus si coffre indisponible. **2/2 PASS.**

## Audit du coffre réel (2026-11-30, lecture seule)

- 819 fichiers, **428 notes .md**, 35,6 Mo.
- Dossiers : `Doc principale` 182, `Formation TSSR` 310, `Strudel` 91, `.rss-dashboard-data` 102, `.obsidian` 31, `Projets` 46, `Inbox` 21, `Trading` 8…
- **5 groupes de doublons exacts (sha256)** : 3 `.canvas` vides = `.obsidian/app.json` ; 10 `.excalidraw.md` vides identiques ; 3 `.base` vides ; 2 LICENSE identiques ; un grand groupe de `.md.docx` (Google Docs) identiques — tous candidats REVIEW (jamais CLEAN automatique).
- **88 orphelines** (ni lien ni backlink) — beaucoup sont des archives Copilot à trier ; **une orpheline n'est pas une note inutile**.
- **258 pièces jointes non référencées** par les notes — candidates REVIEW.
- Liens non résolus : voir `DOCUMENT-LINK-REPAIR.md` (résolveur amélioré : ancres, blocs, Unicode, casse, dossiers).

## Règles de sécurité

- Aucune opération destructive exécutée sur le coffre réel dans cette mission : **plan uniquement** (`VAULT-CLEANUP-PLAN.md`).
- Jamais de suppression massive si Google Drive/FUSE est indisponible.
- Aucune donnée personnelle dans les rapports (chemins + tailles + raisons uniquement).
