# Audit de sortie Obsidian — Knowledge Studio (LOT 1)

Date : 2026-11-30. Branche : `feat/mother-v2-knowledge-studio` (depuis `integration/mother-os-v2` @ `1490cef`).
Machine : PC fixe Pop!_OS (session). Ne pas toucher à `workstation/thinkpad-v2`.

## LOT 0 — Vérification de la version installée (résultats)

- Dépôt propre ; `git fetch` OK ; `integration/mother-os-v2` = origin = **`1490cef`** ; tag **`v2.0.0-rc.1`** présent localement et sur origin (pointe `1490cef`).
- Versions : super-ia `0.20.0`, desktop/memory/watch/connect `0.1.0`, release `2.0.0-local` (signé). Recette 3220 et install 3230 servent le même build RC1 (`/api/modules` identique).
- Processus/ports : historique 3210+8765 (pid 533309, clone `MU-TH-UR-6001-obsidian-test`), recette 3220, staging 3230, Ollama 11434 ; systemd `mother-link.service` + `mother-link-firewall.service` actifs ; **aucune unité `mother-thinkpad.service`** (staging manuel).
- Manifeste distributions : signature ed25519 valide, sha256 amd64/arm64 conformes. Navigateur : cache contourné par hash d'actif Vite (nouveau bundle servi).
- Aucune mise à jour nécessaire : install == recette == dépôt == RC1.

## LOT 1 — Cartographie des dépendances Obsidian

| Dépendance | Fichier / emplacement | Classe | Remarque |
|---|---|---|---|
| Entrée LAN 8765 (`/ia/*`, Bearer) | `src/web/obsidian-entry.ts`, `lan-auth.ts`, `server.ts:1545` | **nécessaire temporairement** | service historique pid 533309 ; désactivée par défaut en V2 (P1) |
| Plugin superia-bridge | `integrations/obsidian/superia-bridge/main.js` | **à remplacer** | remplacé par Mother Desktop + API V2 |
| Plugin quant-trading | `integrations/obsidian/quant-trading/main.js` | **archivable** | Quant Studio V2 read-only |
| `vault_search` / `vault-context.ts` | `server.ts:438`, `vault-context.ts` | **remplacée** | lecture seule sur `~/GoogleDrive/SuperIA-Vault` ; à migrer vers `/api/docs/*?vault=` |
| Données RSS `.rss-dashboard-data` | coffre `.rss-dashboard-data/` + `📥 Veille RSS — import.opml` | **remplacée** | 100 flux importés dans Mother Watch (Live Memory) ; originaux conservés |
| Formats documentaires | coffre : `.md`, `.canvas` (7), `.excalidraw.md` (2+), `.base`, `.docx` | **à remplacer** | LOT 2/4 (Reader/Canvas) ; `.docx` → conversion lecture seule |
| Sonic | `Strudel/` dans le coffre + Sonic Lab | **nécessaire temporairement** | Sonic Studio V2 autonome déjà livré |
| Quant | `Trading/` dans le coffre + console | **nécessaire temporairement** | Quant read-only, aucun trading réel |
| Configs Obsidian | `.obsidian/` (31 fichiers), `workspace.json` | **obsolète** en V2 | jamais modifié (coffre RO) |
| Scripts | `services/`, `scripts/` historiques | **archivable** | non modifiés |

Règle : aucune nouvelle fonctionnalité spécifique à Obsidian ; les services historiques restent tant que les remplaçants ne sont pas qualifiés.

## Lots suivants (plan)

- LOT 2 Mother Reader (Markdown complet, tableaux, code, sommaire, PDF, plein écran, favoris, historique, annotations séparées, recherche dans le document).
- LOT 3 Mother Writer (éditeur propre, un moteur cohérent, IA locale facultative soumise à validation).
- LOT 4 Mother Canvas (Excalidraw local, .excalidraw.md, JSON Canvas, Mermaid).
- LOT 5 Mother Graph (graphe documentaire utile, filtres, orphelins/liens cassés).
- LOT 6 Mother Library (explorateur de ressources, contrats Asset Store V05B).
- LOT 7 Nettoyage du coffre (inventaire, corbeille, archivage — après qualification).
