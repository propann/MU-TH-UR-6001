# CONVERGENCE THINKPAD — Mother V2

Date : 2026-11-30 (inventaire en lecture seule). Machine : ThinkPad E14 Gen 6, Pop!_OS 24.04, `pop-os` / 192.168.2.59. Dépôt : `/home/azoth/MU-TH-UR-6001`, branche locale `feat/thinkpad-pop-os-20261129` (base `c1abba0`).

Règles appliquées pendant cette étape : aucune écriture dans le coffre Google Drive, aucun écrasement de plugin (SuperIA Bridge **1.16.0 conservé** dans le coffre, 1.13.0 non installé), aucun service supprimé, aucun trading réel (dry-run confirmé), aucune donnée privée importée dans Git. `docs/THINKPAD-POP-OS-2026-11-29.md` (non suivi) **préservé sans modification**.

---

## 1. État réel des installations (constaté, pas d'installation effectuée)

| Élément | État constaté |
|---|---|
| Montage Drive | `google-drive:` monté en FUSE sur `/home/azoth/GoogleDrive` (rw, vfs-cache full) — actif |
| Obsidian | Flatpak 1.15.1, coffre `SuperIA-Vault` ouvert (cf. THINKPAD-POP-OS-2026-11-29.md) |
| Plugin SuperIA Bridge | **1.16.0** dans le coffre (main.js 162 315 o, sonic-engine.html 1 140 237 o, sonic-snippets.json, styles.css 25 825 o, data.json 375 o) — intact |
| Autres plugins coffre | obsidian-excalidraw-plugin, rss-dashboard, quant-trading (inchangés) |
| Ollama local | service `ollama.service` actif, écoute **127.0.0.1:11434 uniquement**, 4 modèles (voir §4), aucun modèle en mémoire (`/api/ps` vide) |
| Serveur commun | `http://192.168.2.132:8765/ia/` joignable, répond `{"ok":true,"mode":"obsidian"}` ; seules les routes `/ia/api/*` du mode Obsidian sont publiées |
| `/opt/mother-thinkpad` | **absent** (`/opt` ne contient aucun répertoire mother) |
| Service systemd Mother | **aucun** (ni `mother-*`, ni `mother-link` ; `mother-link.service` existe seulement dans le dépôt, branche `feat/mother-link`) |
| Port interface Mother | **aucun écoute sur 3230** (ni 3210) ; seules écoutes locales : 11434 (Ollama), 631, 9050, DNS — **Mother Desktop non déployé** |
| Processus mother-link | **aucun** en cours d'exécution sur le ThinkPad |
| Node.js | v22.23.2 (compatible `engines >=22.5` de super-ia) |

Note écart avec l'ordre : le dépôt Mutter V2 prévoit le port **3210** (`superia web --port`, défaut 3210, `src/web/cli.ts`) et la cible d'installation **`/opt/mother`** (`docs/migration/mother-os-v2/MOTHER-INSTALLER.md`, branche `feat/mother-v2-installer`), pas 3230 ni `/opt/mother-thinkpad`. La branche **`feat/mother-v2-first-contact` n'existe pas** sur le remote (36 branches, `git fetch` + `ls-remote` vérifiés deux fois, aucune correspondance) — la mise à jour du dépôt signalée n'est pas encore arrivée. Base de travail utilisée en attendant : `feat/mother-v2-vault-connect` (cockpit le plus complet) + `feat/mother-v2-connect` (Mother Connect/Watch) + `integration/mother-v2-foundation` (docs/rapports).

## 2. Comparaison des versions Sonic (lecture seule)

| Source | Version | Taille main.js | Particularités |
|---|---|---|---|
| Dépôt `main` (`components/super-ia/integrations/obsidian/superia-bridge/`) | **1.13.0** | 104 997 o | chat, mémoire, voix, trading, notes ; endpoints `api/chat/models`, `api/chat`, `api/memory`, `api/speech`, `api/trading/status`, `api/conversations` |
| Coffre Drive (`.obsidian/plugins/superia-bridge/`) | **1.16.0** | 162 315 o | 1.13.0 + ajouts ci-dessous + `sonic-engine.html` embarqué (Sonic Native V4) |
| Branche `fix/v2-sonic-convergence` | manifeste 1.16.0 | 155 476 o | Sonic V4 intégré (rapport FIX-07), proche du coffre mais non identique |

### Fonctionnalités/corrections présentes **uniquement dans 1.16.0** (diff 963 lignes, 784 ajouts)

- **Sonic Studio intégré au bridge** : mixeur/canaux/faders (`sonic-studio-mixer`, `sonic-side-fader`), Auto-Mix, projets `sonic-project-v1` (1 bloc projet max, ≤ 30 000 o), instruments `sonic-instruments-v1`, snippets Strudel, transport PLAY/STOP/UPDATE, « Partition modifiée par Mother · UPDATE pour jouer », sauvegarde note avec métadonnées (`redige_par: manuel|manuel_et_mother`, `moteur: strudel 1.0.1`). Moteur servi en iframe sandboxée (`sandbox="allow-scripts"`, CSP `default-src 'none'`, postMessage `origin === 'null'`, canal `sonic-v2`).
- **AI Lab / métriques cluster** : appels `api/ai/metrics` et `api/ai/nodes`, affichage « Modèle / nœud / profil », médianes fenêtre glissante, « Mémoire GPU utilisée », « Résidence des modèles », avertissement « Ce modèle ne prend pas en charge les outils MCP ».
- **Transport Mother Link affiché** : `transport==='mother-link' ? 'Mother Link / mTLS' : 'Ollama local ou tunnel historique'`, « Connexion Mother », « Mother connectée », « Reconnecter Mother » — distinct du transport Obsidian historique.
- **Garde QuantCore** : « Route QuantCore interdite », « Délai QuantCore dépassé », `open-quantcore`, « Ouvrir le terminal graphique QuantCore » (lecture seule).
- **Modèles abliterated** : `mother-qwen3-8b-ablit-q4km:latest` référencé ; « Références privées Native V4 (licences non vérifiées, modèle local uniquement) ».
- **Historique/recherche local** : « Historiques locaux », « Recherche locale », « Ouvrir la note ».
- **Corrections** : `normalizeEndpoint` refuse user:pass/port 3333 (« Ancien panneau : le port 3333 ne correspond plus au service déployé »), endpoint `/ia/api` normalisé en `/ia/` sur 8765 ; rendu Markdown inerte + affichage modèle/nœud (1.15.0, confirmé dans `docs/mother/`).

### Récupération dans l'architecture autonome (revue faite, import sélectif — le plugin complet et son `data.json` privé **ne sont pas** copiés dans Git)

| Amélioration 1.16.0 | Statut côté Mother V2 | Décision |
|---|---|---|
| Métriques/nœuds (`api/ai/*`) + résidence modèles | déjà couverts par `model-router`, `mother-metrics`, `/api/ai/metrics`, `/api/ai/nodes` (core-modules) | réutiliser tel quel, rien à importer du bridge |
| Transport Mother Link / mTLS | `mother-link` (agent Go) + `MOTHER-CONNECT.md` (V06B : appairage, invitations TTL, empreinte épinglée, aucune clé privée transmise) | le futur transport Mother Connect s'appuie dessus ; ne pas confondre avec l'ancien tunnel Obsidian 8765 |
| Garde QuantCore lecture seule | `quant-tools.ts` (catalogue read-only, whitelist d'arguments, « Argument interdit »), `trading-read`/`quant-read` | équivalent, conservé |
| Sonic Studio autonome | `fix/v2-sonic-convergence` : moteur `sonic-repl` **indépendant d'Obsidian** (Vite autonome, `dist/sonic-engine.html`), 66/66 tests ; FIX-07 Phase D propose de servir `sonic-engine.html` depuis le cockpit | **à récupérer** : servir le moteur depuis Mother Desktop (espace `sonic` actuellement « planned » sur `feat/mother-v2-vault-connect`) |
| Voix Piper avancée (mixeur, tons, débit) | module `speech` actif (Piper local) | écart mineur, à parifier plus tard |

## 3. Coffre documentaire retenu

**`SuperIA-Vault`** (Drive, dossier racine `1qOd-SetSWtOGONX7CujzBCBhB9U72Ygf`), monté localement sur `/home/azoth/GoogleDrive/SuperIA-Vault`.

Justification (au-delà de la version du plugin) :

- **Unicité** : un seul répertoire `.obsidian` sur tout le Drive accessible (racine + dossiers de niveau 1 inspectés ; « Test connexion Drive - temporaire » est vide ; aucun autre coffre dans « Dossier professionnel »).
- **Actualité** : dossier racine modifié 2026-11-10 ; fichiers internes jusqu'au **2026-11-30 07:59** (`workspace.json`, `data.json` du bridge) ; plugin 1.16.0 (2026-11-29 16:47).
- **Configuration** : `community-plugins.json` = excalidraw, rss-dashboard, superia-bridge, quant-trading ; 4 plugins présents avec `data.json` vivants.
- **Contenu** : 843 fichiers dont **428 notes Markdown** — Formation TSSR (311), Doc principale (182), Strudel (113, corpus + morceaux + bibliothèque), `.rss-dashboard-data` (102 flux RSS), Projets (46), Inbox (21), Trading (8), Veille (2), Templates, Ordres-Mission-IA, plus bases `.base` et canevas `.canvas` à la racine.

Aucun original modifié pendant cette étape (lectures rclone/FUSE uniquement).

## 4. Modèles IA réellement accessibles (inventaire vérifié)

### Serveur commun `192.168.2.132:8765` (transport Obsidian historique, mode `obsidian`)

`GET /ia/api/chat/models` → **15 modèles**, `automatic: true` :
`eye-qwen2.5-vl-7b-q4km`, `engineer-qwen2.5-coder-7b-q4km`, `mother-qwen3-8b-ablit-q4km`, `qwen3.5:0.8b`, `huihui_ai/qwen3.5-abliterated:9b`, `qwen3.5:9b`, `qwen3:8b`, `qwen3:14b`, `qwen2.5-coder:14b`, `redule26/huihui_ai_qwen2.5-vl-7b-abliterated`, `qwen2.5-coder:7b`, `huihui_ai/qwen3-abliterated:4b-v2`, `huihui_ai/qwen3-abliterated:8b-v2`, `hf.co/bartowski/huihui-ai_Qwen3-14B-abliterated-GGUF:Q4_K_M`, `hf.co/DuoNeural/Qwen-3.5-9B-Abliterated-GGUF:Q4_K_M`.

`GET /ia/api/ai/nodes` → 2 nœuds, tous modèles `authorized: true` :

- **Pop!_OS** (online, configured) : 7 modèles (jusqu'à qwen3:8b, ~5,2 Go).
- **node-002** (online, `transport: "mother-link"`) : 9 modèles (14B inclus).
- Routeur : `"mother-link"`, RAG `lexical` (budget 5000 ms), `quantTools: 9`.

Autres routes vérifiées : `/ia/api/ai/metrics` (échantillons modèle/nœud/profil/ms OK), `/ia/api/trading/status` (freqtrade 2026.7, hyperliquid futures, **`dry_run: true`, 0 trade ouvert**, stratégie QuantCoreSqueezeAggressiveV2), `/ia/api/speech/status` (Piper, voix `fr_FR-siwis-medium`), `/ia/api/memory`, `/ia/api/conversations`. `/ia/api/vault/draft` non publiée en mode Obsidian.

### Ollama local `127.0.0.1:11434` (ThinkPad)

4 modèles, origine ollama.com / HF : `qwen2.5:3b` (1,9 Go, capabilities **completion + tools**), `gemma2:9b` (5,4 Go, completion seul), `deepseek-r1:14b` (9,0 Go), `qwen2.5-coder:14b` (9,0 Go). Aucun modèle chargé à l'instant (`/api/ps` vide). GPU non validé (CPU uniquement, cf. doc ThinkPad).

### Sélection depuis Mother Desktop

Prévu et présent dans le code des branches V2 : `ChatSpace` + `GET /api/chat/models` + `model-router` (routage local Ollama vs Mother Link selon disponibilité), jeton Bearer en mémoire uniquement (`apps/mother-desktop/src/api.ts`, `lan-auth.ts`). **Non encore déployé sur le ThinkPad** (pas de service, pas de port).

## 5. Fonctionnalités Mother V2 — récupérées vs manquantes

### Modules actifs (registre, branche `feat/mother-v2-vault-connect`)
chat (SSE, catalogue modèles), memory (lecture/propositions), knowledge-store (`/api/vault/search`, `vault-draft` Inbox), speech (Piper), trading (**lecture seule dry-run**), quant-core (**rapports recherche, aucun ordre**), mother-link (mTLS + file de tâches), tool-guard, model-router, diagnostics (`/api/ai/*`), modules (`/api/modules`), **mother-desktop** (servi sur `/desktop`), **mother-memory** (`/api/docs` : édition, recherche, corbeille, journal), **mother-watch** (`/api/watch` : veille RSS/Atom locale, OPML, favoris, archives).

Espaces Desktop actifs : home, chat, memory, watch, link, settings. **« planned »** (non simulés, roadmap V14–V17) : projects, **sonic**, quant (UI), engineering, photo, darkroom, creative-lab, asset-store.

### Checklist ThinkPad (ordre §4) — état constaté

| Exigence | État |
|---|---|
| Installation permanente `/opt/mother-thinkpad` | **absente** (cible dépôt : `/opt/mother`, installateur verrouillé sans release signée) |
| Service systemd | **absent** (modèle `mother-link.service` existe dans le dépôt ; aucun service mother installé) |
| Interface port 3230 | **absente** (aucune écoute ; dépôt prévoit 3210 via `superia web`, cockpit servi sur `/desktop`) |
| Montage coffre Drive le plus récent | **présent** (rclone FUSE, SuperIA-Vault) |
| Mother Memory | code actif (`/api/docs`), lecture du coffre local read-only (`vault-context.ts` : realpath confinement, skip dot-dirs) — **non déployé localement** |
| Mother Watch | code actif (`/api/watch`) — **non déployé localement** |
| Chat IA local + distant | code actif (Ollama 11434 + router mother-link vers 8765/node-002) — **non déployé localement** |
| Mother Connect | documenté + `Connect.tsx` (V06B) — **non déployé** ; agent mother-link non installé sur le ThinkPad |
| Sonic Studio autonome | moteur V4 prêt (`fix/v2-sonic-convergence`, `dist/sonic-engine.html`) ; espace `sonic` encore « planned » dans Desktop — **intégration autonome manquante** |
| Quant lecture seule | **vérifié** : `dry_run: true`, 0 trade, tools read-only côté serveur et côté V2 |

## 6. Écarts Obsidian ↔ Mother Desktop et plan de résolution

| Domaine | Obsidian + Bridge 1.16.0 (actuel) | Mother Desktop V2 (branches) | Plan |
|---|---|---|---|
| Interface | plugin Obsidian | cockpit web `/desktop` sur `superia web` (port 3210) | déployer par l'installateur signé (`mother-installer.mjs install --target /opt/mother`) après arrivée de la branche `feat/mother-v2-first-contact` et validation humaine (plan L0–L8) |
| Transport IA | HTTP 8765 mode obsidian + affichage mother-link | Mother Connect (mTLS, appairage V06B) + routeur local | garder 8765 comme compatibilité, brancher Mother Connect ensuite ; ne pas confondre les deux transports |
| Authentification | token `/api/obsidian/token` côté serveur | `lan-auth.ts` Bearer en mémoire, appairage par empreinte | préserver tel quel, jamais de secret dans Git |
| Sonic | iframe dans Obsidian | moteur autonome V4 à servir par le cockpit | lot « Sonic Studio autonome » (FIX-07 Phase D) |
| Données | coffre Drive (autorité) | Mother Memory local + montage Drive | lecture seule tant que Drive = référence (plan L5) ; aucune double écriture |
| RSS | plugin rss-dashboard | Mother Watch `/api/watch` | importer OPML (48 sources de réserve à ne pas perdre, cf. plan L5) |
| Quant | plugin quant-trading | `trading-read`/`quant-read` | rester lecture seule, aucun ordre |

## 7. Plan de résolution (prochaines étapes)

1. Attendre le push de `feat/mother-v2-first-contact` (mise à jour du dépôt signalée, non reçue à ce jour — re-vérifié par `git fetch`/`ls-remote`), puis reprendre cette branche ; à défaut repartir de `feat/mother-v2-vault-connect`.
2. L0 qualification sur clone isolé (baseline RC5 `6cda37e`) avant toute installation, conformément au plan de migration (le plan est une proposition, pas une autorisation de déploiement).
3. Installation pérenne via `mother-installer.mjs` (cible `/opt/mother`, port 3210 — confirmer si la branche first-contact passe à 3230/`/opt/mother-thinkpad`) + unité systemd ; **ne supprimer aucun service existant**.
4. Monter/pointer le coffre `SuperIA-Vault` en lecture seule pour Mother Memory ; vérifier l'affichage des 428 notes, Strudel, RSS (102 flux), Trading sans toucher aux originaux.
5. Câbler la sélection des 15 modèles distants + 4 locaux dans le chat Desktop ; préserver l'auth (Bearer/lan-auth, mTLS Mother Connect).
6. Intégrer Sonic Studio autonome (servir `dist/sonic-engine.html` depuis le cockpit, sans iframe Obsidian).
7. Quant : conserver dry-run/read-only ; aucun trading réel.

---

*Rapport généré en lecture seule. Aucune modification du coffre Drive, des plugins, des services existants, ni du dépôt Git (ce fichier reste non suivi, comme `THINKPAD-POP-OS-2026-11-29.md`).*
