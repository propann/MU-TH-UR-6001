# VAULT-CLEANUP-PLAN — plan de nettoyage du coffre réel (NON DESTRUCTIF)

Date : 2026-11-30. Source : `vault-doctor audit` du 2026-11-30 (819 fichiers, 428 notes, 35,6 Mo) + `plan`. **Aucune suppression exécutée** — ce document est un plan à valider par l'opérateur. Le coffre reste en lecture seule dans Mother.

## Classification (audit réel)

| Catégorie | Éléments | Exemples (chemins uniquement) |
|---|---|---|
| **KEEP** | contenu documentaire (Doc principale 182, Formation TSSR 310, Strudel 91, Projets 46, Trading 8, Journal, Inbox, racines) | — |
| **MIGRATE** | `.rss-dashboard-data/` (102) — déjà importé dans Mother Watch (100 flux) | `.rss-dashboard-data/data.json` |
| **ARCHIVE** | `.copilot/` (1), archives Copilot à trier sous `Doc principale/.../Archives Copilot - à trier/` | — |
| **REVIEW** | 5 groupes de doublons sha256 (3 `.canvas` vides, 10 `.excalidraw.md` vides, 3 `.base` vides, 2 LICENSE, ~35 `.md.docx` Google Docs identiques) ; 88 orphelines ; 258 PJ non référencées ; liens cassés résiduels | `Sans titre.canvas`, `Drawing 2026-11-19 *.excalidraw.md`, `Ordres-Mission-IA/*.docx`… |
| **CLEAN** | **aucun élément désigné automatiquement** — toute suppression exige un manifeste manuel + sauvegarde vérifiée | — |

## Procédure de nettoyage (à valider)

1. `vault-doctor backup --vault <coffre> --backup <dir hors coffre>` → manifeste sha256.
2. Revue humaine du plan REVIEW → manifeste `clean` explicite (chemin + sha256 + action).
3. `vault-doctor clean --manifest ... --backup ...` → déplace vers la sauvegarde (jamais de suppression définitive), refuse si FUSE indisponible ou modification concurrente.
4. `restore` possible tant que la sauvegarde est intègre (empreintes vérifiées).

## Protections

- Refus systématique si le montage rclone FUSE est indisponible (rc=3).
- Refus si un fichier a changé depuis la sauvegarde (rc=4).
- Jamais de suppression massive sans manifeste précis.
