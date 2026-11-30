# Rapport V08 — Mother Memory (+ P1)

- **Base** : `feat/mother-v2-memory` depuis `fc88e51` (dernier checkpoint Desktop). Mode BUILD CONTRÔLÉ.
- **Instance de recette** : 3220 redémarrée (pid géré `process-8b479d12bb9d-27ce15466926265e4a6c2221`) avec `SUPERIA_HOME=/tmp/mother-v2-recette/home` et `SUPERIA_DOCS_ROOT=/tmp/mother-v2-recette/docs`. Services 3210/8765 (pid 533309) inchangés.

## Phase A — Indépendance (P1)

- **Vérifié avant modification** : `startWebServer({})` n'ouvre aucune entrée LAN — l'entrée Obsidian 8765 n'est activée que par `--obsidian-port` explicite (conservé pour compatibilité historique). Aucun changement de code nécessaire ; couvert par 2 nouveaux tests (défaut sans LAN ; activation explicite avec refus 401 sans Bearer).
- Isolation recette re-vérifiée : aucune variable `AZOTH_VAULT_PATH`/`AZOTH_INBOX_PATH` dans l'environnement du processus 3220 ; coffre documentaire séparé (`/api/docs/status` → racine recette).

## Phase B — Mother Memory (fonctionnel)

- Backend `src/web/document-store.ts` + routes `src/web/routes/docs.ts` (12 endpoints, voir MOTHER-MEMORY-ARCHITECTURE.md).
- Frontend `apps/mother-desktop/src/Memory.tsx` : explorateur, édition/aperçu, sauvegarde avec conflit, renommage, dossiers, corbeille/restauration, recherche, tags/frontmatter, liens internes cliquables, journal, récents.
- Module `mother-memory` passé à `active` (v0.1.0) dans le registre.

## Phase C — Intégration Mother

- Chat : option `docsContext: true` → extraits du coffre documentaire injectés en contexte système (lecture seule, local uniquement). Les outils existants `vault_search`/`inbox_save` (vaultContext) sont préservés.
- Brouillons : `POST /api/docs/draft` écrit dans `Inbox/` avec `status: brouillon` — confirmation humaine requise, aucun écrasement de note existante.

## Phase D — Sécurité documentaire (testée)

403 sur `../`, `.trash/`, `.meta/`, symlink ; 400 hors `.md` ; 404 document absent ; écriture atomique tmp+rename ; versionnement `.versions/` ; 409 conflit avec hash courant ; limites de taille. Aucun envoi vers l'extérieur.

## Phase E — Migration future

`scripts/obsidian-inventory.mjs` (inventaire à blanc, `--json` optionnel) testé sur fixture synthétique (notes, liens rompus, conflits de noms, pièces jointes, non pris en charge) et sur `obsidian/profil-exemple`. **Aucune donnée réelle importée.**

## Phase F — Qualification

| Contrôle | Résultat |
|---|---|
| Suite Super IA | **328/328 PASS** (322 + 6 nouveaux `mother-memory.test.mjs`) |
| Recette Chromium cockpit (`browser-smoke.mjs`) | ALL PASS |
| Recette Chromium Memory (`memory-smoke.mjs`, sur 3220) | **ALL PASS** : chargement, journal auto, édition+sauvegarde (hash), aperçu + lien cliquable, recherche, corbeille, 403 traversée — captures `v08-memory-*.png` |
| Migration Python / Go test+vet | OK |
| `git diff --check` | OK |

Note de méthode : l'injection de texte dans le navigateur de recette passe par `Input.insertText` (événements trusted) — les événements synthétiques ne déclenchent pas le `onChange` de React.

## Fichiers principaux

`src/web/document-store.ts`, `src/web/routes/docs.ts`, `src/web/server.ts` (montage `/api/docs/*` + `docsContext` chat), `src/core/modules/planned-modules.ts`, `tests/mother-memory.test.mjs`, `scripts/obsidian-inventory.mjs`, `apps/mother-desktop/src/{Memory.tsx,App.tsx,api.ts,styles.css}`, `apps/mother-desktop/tests/memory-smoke.mjs`, 1 test de contrat mis à jour (`creative-contracts.test.mjs` : mother-memory active).

## Contraintes respectées

Aucun déploiement, aucune suppression de données historiques, aucune modification de Quant/Sonic, aucun push, aucun accès au service 3210/8765. Arrêt après première version utilisable — en attente de recette opérateur.
