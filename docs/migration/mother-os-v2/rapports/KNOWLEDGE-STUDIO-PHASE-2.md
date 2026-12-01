# KNOWLEDGE STUDIO — PHASE 2 (rapport)

Date : 2026-11-30. Branche `feat/mother-v2-knowledge-studio` (HEAD `a34872e`, publiée sur GitHub).

## Lots livrés

| Lot | Contenu | Preuves |
|---|---|---|
| LOT 4 Canvas | éditeur SVG local (formes/flèches/texte/images, zoom, undo/redo, export SVG/PNG, sauvegarde JSON Canvas dans le coffre de travail) + import read-only `.canvas` (21 éléments sur la carte TSSR) et `.excalidraw.md` (10/10 parsés, LZ-string vendored MIT) | tests canvas + round-trip LZ ; smoke Chromium ALL PASS |
| LOT 6 Library | `GET /api/vaults/:id/library` + UI grille/miniatures/filtres/favoris/aperçu → **267 ressources** sur le coffre réel | test API + smoke (267) |
| LOT 7 Vault Doctor | CLI `scripts/vault-doctor.mjs` : audit/report/plan non destructifs ; backup/clean/archive/restore protégés (manifeste+sha256, refus FUSE down rc=3, refus modif concurrente rc=4) ; audit réel : 819 fichiers/428 notes/5 groupes doublons/88 orphelines/258 PJ ; **plan seul** pour le vrai coffre (`VAULT-CLEANUP-PLAN.md`) | 2 tests doctor PASS ; recette synthétique complète |
| LOT 8 Sortie Obsidian | `OBSIDIAN-EXIT-AUDIT.md` : chaque capacité → remplacement Mother qualifié ; plan de retrait (bridge jusqu'à plus de dépendants, pas de désinstall) | doc |
| Liens (Phase B) | résolveur v2 : ancres `#`, blocs `^`, NFC/NFD + fold accents + casse, dossiers valides, basename unique → graphe réel : 428 notes, 1817 arêtes, **227 cassés résiduels**, 83 orphelines | test graph + API réelle |

## Qualification (LOT 9)

- **363/363 tests PASS** (4 Reader + 1 Writer-ops + 1 graph + 2 canvas/library + 2 doctor + LZ round-trip nouveaux).
- tsc OK · Vite OK · Go vet/test OK.
- Smokes Chromium : graph, library, canvas, reader, writer — ALL PASS (captures `/tmp/mother-v2-recette/captures/ks-*.png`).
- Distributions rebuildées + signées : `.deb` amd64 sha256 `1bc46987…`, arm64 `1980bbb3…`, signature ed25519 VALIDE ; lz-string **vendored** (vérifié dans le .deb) → runtime sans node_modules.
- Sécurité : aucun secret/nouvelle donnée privée tracée ; artefacts gitignorés ; coffre réel lecture seule (aucune écriture ; sha256 vérifiés en amont).
- `git diff --check` OK. Branche publiée (pas de force, pas de merge main/develop).

## Non fait / suites

- Canvas : calques/groupes avancés, sélection multiple, images Excalidraw embarquées (V2.1).
- Writer : assistance IA locale toujours **désactivée** (validation opérateur requise).
- Vault Doctor : exécution du plan sur le vrai coffre — **en attente validation opérateur** (aucune suppression faite).
- Mise à jour instance 3230 : à faire avec sauvegarde+rollback (staging 3220 qualifié).
- Mermaid : rendu dans Reader uniquement (éditeur dédié ultérieur).
