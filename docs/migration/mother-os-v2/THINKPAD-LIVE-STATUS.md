# THINKPAD — statut live Mother V2

Date : 2026-12-01, ~08:30 (session 4 — réseau). Machine : ThinkPad E14 Gen 6, Pop!_OS 24.04, `pop-os` / 192.168.2.59. Branche : `workstation/thinkpad-v2` (base `origin/feat/mother-v2-first-contact` @ `1490cef`, tag `v2.0.0-rc.1` ; toujours **aucun RC2** ; nouvelles branches vues : `feat/mother-v2-watch`, `feat/mother-v2-knowledge-studio`).

## Services réels

| Service | État | Détail |
|---|---|---|
| Mother V2 install **utilisateur permanente** | **ACTIF** | `~/.local/mother-thinkpad/` (paquet staging extrait, indépendant du dépôt Git), lancé par `~/.local/bin/mother-thinkpad-start.sh` → `127.0.0.1:3230`, `SUPERIA_HOME=/home/azoth/.mother-thinkpad`, `AZOTH_VAULT_PATH=/home/azoth/SuperIA-Vault-RO` |
| Démarrage automatique | **posé** | `~/.config/autostart/mother-thinkpad.desktop` (ne démarre que si 3230 libre — coexiste avec le futur service systemd) |
| `/opt/mother-thinkpad` + `mother-thinkpad.service` | en attente sudo opérateur | `install-thinkpad.sh` (résout maintenant le binaire node effectif, >= 22.5 requis) |
| `/healthz` | OK | `{"ok":true,"localOnly":true}` |
| `/desktop` | **200** | cockpit React servi (build Vite local, sans CDN) → http://127.0.0.1:3230/desktop |
| `/sonic` | **200** | Sonic Studio autonome V4 servi localement (`sonic-engine.html` 480 Ko + assets), sans Obsidian ; traversal bloqué (404) |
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
- Scan initial : **685 fichiers indexés** le 2026-11-30 à 21:27:44. **Explication 843 → 685** : 843 = total des objets Drive ; 134 sont sous répertoires dot (`.obsidian` 31, `.rss-dashboard-data` 102, etc.) exclus du parcours documentaire par design ; sur les 709 fichiers visibles, 685 ont été indexés au premier scan — les ~24 restants (doublons `.md.docx` de synchro Docs, etc.) avaient échoué en lstat FUSE pendant le balayage à froid. Rescan à chaud en cours pour les récupérer (détection des changements externes).
- **Stabilité au redémarrage vérifiée** (session 3) : restart de Mother → coffre toujours monté/défaut, index conservé ; unmount/remount du FUSE → rescan incrémental OK. **Bug trouvé et corrigé** : un scan lancé alors que le FUSE était démonté vidait l'index (répertoire vide = tout « removed ») → garde-fou ajouté (scan vide suspect = 503, index jamais vidé) + test de régression : **354/354 tests PASS**.
- Vérifiés sur données réelles : arbre racine, frontmatter (`Accueil SuperIA.md` : cssclasses, tags), backlinks (wikilinks résolus), recherche plein texte (`Freqtrade` → 12 résultats dont `Projets/Quant Core — console de trading Freqtrade.md`), pièce jointe PNG → 200 `image/png` 59 000 o.
- Intégrité : sha256 identiques entre montage rw historique et montage RO (échantillon + plugin 1.16.0 162 315 o, mtime 2026-11-29 16:47:50 identique). **Aucune modification des originaux.**

## Mother Watch

- Import : `POST /api/watch/import/vault-rss` → **100 flux, 15 catégories** depuis `.rss-dashboard-data/data.json` du coffre (lecture seule ; repli OPML racine non nécessaire).
- Réglages : `preferFrench: true`, plafond 30/jour, refresh 120 min, `summaryEnabled: false` (aucune IA systématique sur les articles), mots exclus (reddit, sponsored, promo, crypto, rumeur), budgets par catégorie.
- **Refresh testé** (session 2) : `POST /api/watch/refresh {"id":1}` (CERT-FR Alertes) → 40 items lus en 1,8 s, 0 ajoutés (rétention 7 j), 40 ignorés ; 60 articles déjà en base. Pipeline réseau OK.

## IA

- Local (`/api/chat/models`) : qwen2.5:3b, gemma2:9b, deepseek-r1:14b, qwen2.5-coder:14b.
- Chat SSE testé : qwen2.5:3b ~9,5 s / **11,59 tok/s** ; gemma2:9b (sélection modèle OK, 2ᵉ modèle qualifié) 4,06 tok/s en génération, 76 s total au 1ᵉʳ appel (chargement 5,4 Go en RAM), nœud `pop-os`, usage rapporté.
- Erreurs : question vide → 400 ; fournisseur distant → 403 « Politique IA locale » ; modèle inconnu → erreur Ollama claire. Aucune fuite.
- Distant : 15 modèles via `192.168.2.132:8765/ia/api/chat/models` (7 sur Pop!_OS, 9 sur node-002 transport `mother-link`, routeur `mother-link`, RAG lexical 5000 ms, 9 outils quant). Routage distant côté ThinkPad **en attente d'appairage Mother Connect** (cibles mTLS non encore configurées — voir THINKPAD-DIAGNOSTICS).
- Aucun nouveau modèle téléchargé. Aucun document transmis à une IA cloud (policy locale confirmée par le 403).

## Mother Connect

- Identité persistante créée : id `mother-core`, empreinte `f23d6f59c501…99cbc` (ECDSA P-256, clé privée 0600 dans `~/.mother-thinkpad/connect/`, jamais exposée par l'API).
- Machines appairées : aucune pour l'instant. Invitation créée (jeton 24 o, TTL 10 min) pour préparer le premier appairage.
- **Topologie réseau réelle (session 4, voir THINKPAD-NETWORK.md)** : node-001 = `.132:8767` mTLS (firewall peer-only, filtré depuis le ThinkPad — non contourné) ; **`.132:8766` = FreqUI/Quant RO (nginx), PAS mother-link** ; node-002 = `.128:8766` mTLS (Windows RTX 4060 Ti) ; chemin autorisé ThinkPad→réseau = **routeur `.132:8765`** (`router: "mother-link"`). IA distribuée qualifiée via 8765 : node-002 4b → **52,89 tok/s**, qwen3:14b → 23,5 tok/s, auto → qwen3:8b 20,73 tok/s (vs 11,59 tok/s local CPU) ; erreur propre si modèle sans nœud. Appairage direct préparé (empreinte `thinkpad-core` `db87b0a9…`) + ordre de mission serveur séparé (`MISSION-SERVEUR-COMMUN.md`). Aucun port Internet ouvert ; VPS non touché.

## Quant

- Local : `user_data/config.json` → `"dry_run": true` ; **aucun processus freqtrade** sur le ThinkPad.
- Distant (8765) : `dry_run: true`, `bot_state RUNNING` (sur le serveur), **0 trade ouvert**, hyperliquid futures, stratégie QuantCoreSqueezeAggressiveV2. Accès Mother : `trading-read` / `quant-read` (lecture seule, whitelist d'arguments). **Aucun trading réel, aucun bot démarré.**

## Performances mesurées

- Node Mother : ~0,2–0,8 % CPU, ~75–98 Mo RAM au repos.
- Scan FUSE complet : ~32 min (froid) ; recherche documentaire : secondes (cache chaud) à ~90 s (froid) — voir recommandations.
- Captures headless OK — Chromium snap 1366×768 + 1920×1080, Chromium flatpak 158, `/sonic` 1366×768 (`~/.mother-thinkpad/captures/`, sans données personnelles). Brave headless non concluant ici (sandbox/dbus) ; même moteur Chromium.
- **Sonic Studio qualifié physiquement (session 3, sonde CDP sur `/sonic` live)** : PLAY → peak **0,048** « Audio running · code évalué » ; UPDATE → peak **0,057** (nouveau code appliqué) ; STOP → peak **0,000** après 4,5 s, statut « STOP ». La recette bundle de la branche (`browser-audio.mjs`) confirme un signal non nul en iframe isolée.

## Tests

`node --test tests/*.test.mjs` : session 2 = 352/353 (échec V18B : `distributions/` non généré car **Go absent** — cause racine identifiée précisément). Session 3 : Go 1.23.4 installé en user-level (`~/go/bin`), `scripts/build-distributions.mjs` exécuté → `.deb` amd64 26 Mo + arm64 + release signé, binaire `mother-link` 9,7 Mo OK → **354/354 PASS** (353 + régression anti-vidage de l'index).
