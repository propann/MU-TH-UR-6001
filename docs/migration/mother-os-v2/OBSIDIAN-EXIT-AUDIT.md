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

## Mise à jour LOT 8 (2026-11-30, Knowledge Studio Phase 2)

| Capacité | Remplacement Mother V2 | État |
|---|---|---|
| Lecture documents | Mother Reader (Markdown complet, sommaire, PDF, recherche, annotations) | ✅ qualifié (smoke Chromium) |
| Écriture | Mother Writer (barre d'outils, autosave, versions, modèles) | ✅ qualifié — IA locale facultative **non activée** (validation requise) |
| Dessin | Mother Canvas (SVG local, .canvas/.excalidraw.md read-only, export SVG/PNG) | ✅ qualifié |
| Graphe | Mother Graph (428 notes, 1817 arêtes sur le coffre réel) | ✅ qualifié |
| Recherche | `/api/docs/search` + recherche dans le document (Reader) | ✅ |
| Veille RSS | Mother Watch (100 flux importés depuis `.rss-dashboard-data`) | ✅ |
| Ressources | Mother Library (267 ressources, miniatures, favoris) | ✅ |
| IA | chat local Ollama + `vault_search` lecture seule | ✅ (100 % local) |
| Sonic | Sonic Studio V2 (convergé FIX-07) | ✅ |
| Quant | Quant Studio read-only | ✅ (inchangé) |
| Connexions distantes | Mother Connect (mTLS, appairage) | ✅ |

**Encore dépendants d'Obsidian (temporaire)** : entrée LAN 8765 + bridge superia-bridge (autres machines), service historique 3210/8765 (non arrêté), `.obsidian/` configs, `.docx` (lecture seule), Inbox historique.

**Plan final de retrait** : (1) arrêter le bridge quand plus aucune machine n'y dépend ; (2) récupérer les données plugins restantes (RSS fait) ; (3) ne PAS désinstaller Obsidian à ce stade ; (4) nettoyer le coffre selon `VAULT-CLEANUP-PLAN.md` après validation.

## Lots Knowledge Studio

- LOT 2 Reader ✅ · LOT 3 Writer ✅ · LOT 4 Canvas ✅ · LOT 5 Graph ✅ · LOT 6 Library ✅ · LOT 7 Vault Doctor ✅ (plan seul pour le vrai coffre) · LOT 8 ✅ (ce document) · LOT 9 qualification en cours.
