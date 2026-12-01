# THINKPAD — statut live Mother V2

Date : 2026-11-30, ~22:30. Machine : ThinkPad E14 Gen 6, Pop!_OS 24.04, `pop-os` / 192.168.2.59. Branche de travail : `workstation/thinkpad-v2` (depuis `origin/feat/mother-v2-first-contact` @ `1490cef`).

## Services réels

| Service | État | Détail |
|---|---|---|
| Mother V2 (niveau utilisateur) | **ACTIF** | `node dist/index.js web serve --host 127.0.0.1 --port 3230`, pid 604010, `SUPERIA_HOME=/home/azoth/.mother-thinkpad`, `AZOTH_VAULT_PATH=/home/azoth/SuperIA-Vault-RO` |
| `/healthz` | OK | `{"ok":true,"localOnly":true}` |
| `/desktop` | **200** | cockpit React servi (build Vite local, sans CDN) → http://127.0.0.1:3230/desktop |
| rclone montage coffre RO | **ACTIF** | `google-drive:SuperIA-Vault` sur `/home/azoth/SuperIA-Vault-RO`, FUSE **ro** (écriture → EROFS vérifié) |
| rclone montage Drive historique | inchangé | `google-drive:` rw sur `/home/azoth/GoogleDrive` (ne pas toucher) |
| Ollama | actif | `127.0.0.1:11434`, 4 modèles, aucun chargé |
| Serveur commun 192.168.2.132:8765 | joignable | mode `obsidian`, 15 modèles, nœuds Pop!_OS + node-002 (mother-link) |
| Install permanente `/opt/mother-thinkpad` | **EN ATTENTE sudo opérateur** | kit prêt : `components/super-ia/install/thinkpad/install-thinkpad.sh` (commandes sudo exactes), paquet staging testé hors dépôt sur port 3231 |
| systemd `mother-thinkpad.service` | **préparé, non posé** | unité durcie prête (`install/thinkpad/mother-thinkpad.service`), port 3230, loopback |
| Raccourci graphique | **posé** | `~/.local/share/applications/mother-thinkpad.desktop` |
| Instances historiques 3210 / 8765 / 3220 | **non modifiées** | aucune écoute locale sur ces ports côté ThinkPad ; 8765 distant intact |

## Modules (inventaire `/api/modules`)

Actifs : chat, memory, knowledge-store, speech, diagnostics, model-router, modules, **mother-connect**, **mother-desktop**, **mother-link**, **mother-memory**, **mother-watch**, quant-core, tool-guard, trading.
Planned (non simulés) : asset-store, photo-lab, darkroom, creative-lab. Espace **Sonic Studio = planned** dans le Desktop.

## Mother Memory (coffre réel, lecture seule)

- Montage : `/api/vaults/mount` → `vault-61ae6cd3639e` (mode `read-only`), défini par défaut (`/api/vaults/default`).
- Scan : **685 fichiers indexés** le 2026-11-30 à 21:27:44 (843 objets au total incluant répertoires dot; conforme à l'inventaire de référence 428 notes / 843 fichiers / ~33,9 Mio).
- Vérifiés sur données réelles : arbre racine, frontmatter (`Accueil SuperIA.md` : cssclasses, tags), backlinks (wikilinks résolus), recherche plein texte (`Freqtrade` → 12 résultats dont `Projets/Quant Core — console de trading Freqtrade.md`), pièce jointe PNG → 200 `image/png` 59 000 o.
- Intégrité : sha256 identiques entre montage rw historique et montage RO (échantillon + plugin 1.16.0 162 315 o, mtime 2026-11-29 16:47:50 identique). **Aucune modification des originaux.**

## Mother Watch

- Import : `POST /api/watch/import/vault-rss` → **100 flux, 15 catégories** depuis `.rss-dashboard-data/data.json` du coffre (lecture seule ; repli OPML racine non nécessaire).
- Réglages : `preferFrench: true`, plafond 30/jour, refresh 120 min, `summaryEnabled: false` (aucune IA systématique sur les articles), mots exclus (reddit, sponsored, promo, crypto, rumeur), budgets par catégorie. **Aucun article téléchargé** (refresh non lancé sans validation réseau).

## IA

- Local (`/api/chat/models`) : qwen2.5:3b, gemma2:9b, deepseek-r1:14b, qwen2.5-coder:14b.
- Chat SSE testé (qwen2.5:3b) : statut → sources → deltas → done, ~9,5–35 s selon charge, **11,59 tok/s**, usage rapporté, nœud `pop-os`.
- Erreurs : question vide → 400 ; fournisseur distant → 403 « Politique IA locale » ; modèle inconnu → erreur Ollama claire. Aucune fuite.
- Distant : 15 modèles via `192.168.2.132:8765/ia/api/chat/models` (7 sur Pop!_OS, 9 sur node-002 transport `mother-link`, routeur `mother-link`, RAG lexical 5000 ms, 9 outils quant). Routage distant côté ThinkPad **en attente d'appairage Mother Connect** (cibles mTLS non encore configurées — voir THINKPAD-DIAGNOSTICS).
- Aucun nouveau modèle téléchargé. Aucun document transmis à une IA cloud (policy locale confirmée par le 403).

## Mother Connect

- Identité persistante créée : id `mother-core`, empreinte `f23d6f59c501…99cbc` (ECDSA P-256, clé privée 0600 dans `~/.mother-thinkpad/connect/`, jamais exposée par l'API).
- Machines appairées : aucune pour l'instant. Invitation créée (jeton 24 o, TTL 10 min) pour préparer le premier appairage.
- Audit LAN : seul `192.168.2.132:8765` répond ; node-002 y est annoncé en `mother-link`. Aucun port Internet ouvert ; VPS non touché ; WireGuard seulement préparé (doc), non configuré.

## Quant

- Local : `user_data/config.json` → `"dry_run": true` ; **aucun processus freqtrade** sur le ThinkPad.
- Distant (8765) : `dry_run: true`, `bot_state RUNNING` (sur le serveur), **0 trade ouvert**, hyperliquid futures, stratégie QuantCoreSqueezeAggressiveV2. Accès Mother : `trading-read` / `quant-read` (lecture seule, whitelist d'arguments). **Aucun trading réel, aucun bot démarré.**

## Performances mesurées

- Node Mother : ~0,2–0,8 % CPU, ~75–98 Mo RAM au repos.
- Scan FUSE complet : ~32 min (froid) ; recherche documentaire : secondes (cache chaud) à ~90 s (froid) — voir recommandations.
- Captures headless Chromium 1366×768 et 1920×1080 OK (`~/.mother-thinkpad/captures/`, sans données personnelles).

## Tests

`node --test tests/*.test.mjs` : **353 tests, 352 pass, 1 fail** — le failing est `V18B : contenu des distributions produites`, qui exige le binaire `mother-link` compilé (Go absent du ThinkPad) : limitation d'environnement, pas une régression (à rejouer sur une machine avec Go).
