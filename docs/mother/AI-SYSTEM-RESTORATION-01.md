# AI SYSTEM RESTORATION 01 — checkpoints (GAMMA)

Branche : `fix/ai-system-restoration-01`. Checkpoint après chaque lot validé.

## LOT 01 — Inventaire et diagnostic (2026-12-03, mesures réelles)

### Cartographie réseau (Tailscale)

| Machine | IP Tailscale | État | Accès constaté |
|---|---|---|---|
| mother-alpha (PC fixe Pop!_OS, RTX 3060 Ti) | 100.67.97.17 | online, **direct** 70 ms | SSH 22 ouvert, 443 ouvert, **8767 fermé côté Tailscale** (service écoute sur ancienne IP LAN 192.168.2.132:8767) |
| mother-beta (ThinkPad) | 100.72.170.51 | online via DERP 155 ms | aucun port ouvert |
| mother-gamma (Windows, RTX 4060 Ti) | 100.70.76.71 | online | voir ci-dessous |
| mother-cloud (IONOS) | 100.95.193.27 | online 23 ms | SSH 22 ouvert |
| omarchy | 100.87.191.72 | **offline** (21 j) | même machine physique que Gamma (dual boot) — **non comptée comme ressource indépendante** |

### Services Gamma actifs

- `ollama.exe` 0.40.18 (PID 14208) — écoute **127.0.0.1:11434 uniquement** (loopback OK). 10 modèles installés (voir LOT 02). Aucun téléchargement effectué.
- `mother-link.exe` service Windows (PID 3600) — écoute `192.168.2.128:8766` (**IP LAN périmée**, poste en 192.168.1.133 → port injoignable). Config `C:\ProgramData\MotherLink\node.json` non lisible/modifiable (azoth non admin).
- `mother-link.exe` instance utilisateur (PID 14784) — écoute **`100.70.76.71:8767`** (Tailscale uniquement), mTLS, voir LOT 03.
- Port **8899 non en écoute** (pont temporaire reste fermé). Pare-feu Windows : règle existante sur 8766 ; 8767 atteint sans règle dédiée (profil Tailscale).
- Certificats : `AppData/Local/MotherLink/identity` (CN=desktop-002, client), `peer.crt` (CN=node-001), `ts-gamma/server` (CN=node-002, SAN 100.70.76.71, empreinte `b8f5d797…e624a14`), `ts-gamma/client-core.crt` (CN=mother-core, empreinte `3093…3c09`, cert client Alpha).
- Worker Gamma V06 (`gamma-cli.js`) : non enregistré en tâche planifiée ; `~/.mother/gamma/queue` vide ; super-ia non démarré (aucun node.exe).
- Docs lus : AGENTS.md, NOSTROMO-NETWORK.md, GAMMA-01.md, RECETTE-RC4, PRODUCTION-CONVERGENCE-2026-12-03, registre V06 (`src/link/capabilities.ts`).

## LOT 02 — Moteur Gamma restauré/qualifié (benchmarks réels, 2026-12-03)

- Pilote NVIDIA 621.14, RTX 4060 Ti 16 380 MiB détectée (`nvidia-smi` OK).
- Génération + streaming + embeddings mesurés (Ollama loopback) :

| Modèle | TTFT (stream) | Tokens/s | VRAM | Résultat |
|---|---|---|---|---|
| qwen3:8b | 4,2 s (chargement inclus) | 46,7 tok/s (non-stream, 604 tok/12,9 s) | ~13,1 Go | réponse complète `done:true` |
| qwen2.5-coder:7b (code) | 45 ms (chaud) | mesuré sur 11 tok | — | réponse complète OK |
| embeddinggemma:latest (embeddings) | — | — | — | vecteur **768 dims** OK |
| huihui qwen2.5-vl-7b (multimodal) | 43 s (chargement inclus) | — | 14,2 Go | image test 8x8 rouge → « Rouge uni, simple, minimaliste. » (réponse correcte) |

- Streaming vérifié (événements NDJSON `done:false…done:true`). Stabilité OK sur les modèles testés. Aucun nouveau modèle téléchargé.

## LOT 03 — Mother Link (2026-12-03)

- Écoute Gamma : instance utilisateur `mother-link.exe` sur **`100.70.76.71:8767`** (Tailscale uniquement, PID 14784). Service Windows (PID 3600) toujours sur `192.168.2.128:8766` — **IP LAN périmée** (poste en 192.168.1.133), config `C:\ProgramData\MotherLink\node.json` non modifiable sans admin → contourné par l'instance utilisateur (même binaire, mêmes règles mTLS). Référence obsolète documentée.
- mTLS intact : TLS 1.3, certificat client requis (handshake rejeté sans cert, logs serveur) ; serveur CN=node-002 SAN 100.70.76.71 ; ClientCA = cert client CN=mother-core (Alpha). Ollama loopback 127.0.0.1:11434 ; **8899 fermé** ; pare-feu Windows inchangé.
- Heartbeat/worker V06 : `gamma-cli.js status` OK (descripteur mother-gamma, 56 threads, RTX 4060 Ti 16 380 MiB, 10 modèles). Worker non enregistré en tâche planifiée (voir LOT 09).
- Alpha : mother-link écoute sur IP LAN périmée `192.168.2.132:8767` (non joignable via Tailscale, pas de sudo côté Alpha) — **bloquant pour Gamma→Alpha**, à corriger côté Alpha (admin requis).

## LOT 04 — Tests distribués réels (2026-12-03)

| Test | Source → Calcul | Preuve | Résultat |
|---|---|---|---|
| Alpha → Gamma | 100.67.97.17 → 100.70.76.71:8767 (mTLS, cert mother-core) | POST /api/chat qwen3:8b : `done:true`, **138 tok en 3,17 s = 49,0 tok/s**, réponse « 2+2=4. » ; **GPU Gamma à 96 % / 14 222 MiB** pendant le calcul (nvidia-smi) | **OK** |
| Gamma → Alpha | — | Alpha ML sur IP LAN périmée, injoignable via Tailscale | **BLOQUÉ** (fix côté Alpha, admin requis) |
| Beta → Gamma | — | Beta aucun port ouvert, pas d'accès SSH | **BLOQUÉ** (accès Beta requis) |
| Cloud → Gamma | — | Cloud SSH sans identifiants production | **À COORDONNER** avec responsable production |
| Cloud → Alpha | — | idem | **À COORDONNER** |

Aucun test depuis Gamma vers sa propre IP Tailscale n'a été comptabilisé.

## LOT 05 — Routeur IA (2026-12-03)

- Correction : libellé du nœud local codé en dur « pop-os » sur machine Windows → `localNodeLabel()` (hostname sous Windows, « pop-os » sous Linux). Fichiers : `chat-node-pool.ts`, `server.ts` (liste nœuds + 4 fallbacks), `mother-diagnostics.ts`, `mother-metrics.ts`. Tests adaptés (17/17 OK : chat-node-pool-gpu, mother-link, mother-metrics, mother-link-v2).
- Vérifié sur Gamma : `/api/ai/nodes` → `azoth-1 online 9 modèles`, `Windows (11435) offline` ; router `local`. Sélection manuelle modèle OK (qwen3:8b → « Quattro », qwen2.5-coder:7b → code python correct, node `azoth-1`). Modèle inconnu → erreur explicite `model '...' not found`. Streaming OK (événements SSE `done` avec usage). Aucune substitution silencieuse, aucune API externe (vérifié : `/api/chat/models?provider=x` → 403).

## LOT 06 — AI Lab (2026-12-03)

- Desktop `/desktop/` → CHAT · AI LAB : liste des 9 modèles locaux affichée ; nœuds `azoth-1:online` / `Windows:offline` (tunnel 11435 historique, correctement hors ligne). Pas de refonte graphique.

## LOT 07 — Chat Mother (2026-12-03)

- Conversation simple OK (non-stream + streaming SSE), modèle = modèle réellement exécuté (vérifié `node`/`model` dans la réponse), historique persisté (conversation sauvée), erreur modèle absent claire. Annulation : voir LOT 08.

## LOT 08 — Résilience (2026-12-03)

- Annulation en cours de streaming : abort client à 3 s → arrêt propre, aucune génération fantôme (Ollama /api/ps inchangé après 3 s).
- Modèle absent → erreur explicite (`model '...' not found` / 403 non autorisé côté Mother Link).
- Arrêt du worker Mother Link (PID tué) → depuis Alpha : **HTTP 000** (indisponibilité claire, pas de réponse fantôme) ; redémarrage → **HTTP 200**, inférence qwen3:8b `done:true` (réponse 3*3 reçue). Reconnexion OK.
- Arrêt d'Ollama : **non exécutable** (processus protégé, kill refusé sans élévation) — couvert par le nœud 11435 offline et les erreurs explicites ci-dessus.
- Pas de jobs fantômes observés ; file d'attente V06 vide (`~/.mother/gamma/queue`).

## LOT 09 — Démarrage automatique (2026-12-03)

- Existant et vérifié : service `MotherLink` AUTO_START DELAYED (port d'origine 8766, IP LAN périmée — documenté) ; dossier Startup utilisateur : `Ollama.lnk` (Ollama au login) + `MotherGammaWorker.cmd` (worker V06 `gamma-cli.js run`, garde-fou anti-double).
- Ajouté : `MotherLinkTailscale.cmd` dans Startup → démarre l'instance utilisateur Mother Link **100.70.76.71:8767** au login si le port n'est pas déjà en écoute (garde-fou anti-double, aucun admin requis).
- Worker Gamma relancé et actif (`gamma-agent 0.1.0`, boucle 2000 ms). super-ia web relancé (3210 loopback). Omarchy : offline (dual boot même machine) — qualification différée sans installation, aucune modification.
- Aucune machine redémarrée.

## LOT 10 — Intégrations applications (2026-12-03)

- Consommateurs IA de `/api/chat` dans Desktop : Chat Mother/AI Lab (`App.tsx`), Command Deck, Creative Lab — tous via le routeur local (Ollama loopback), aucun appel externe (403 si provider distant demandé).
- Mother Watch : aucun appel IA (déterministe) — inchangé. Sonic Studio : pas de dépendance IA. Quant : indépendant du LLM (tools quant séparés, `quantTools`).
- Aucun contrat obsolète identifié sur Gamma ; erreurs de routage corrigées en LOT 05 (libellé nœud).

## LOT 11 — Livraison (2026-12-03)

- Branche `fix/ai-system-restoration-01` (base develop 5418e20). Commits : 98c69f0 (LOT 01-02), 6706d55 (LOT 05-07 + fix libellé nœud), 504b1c5 (LOT 08), 390fd4a (LOT 09-10), + commit final.
- Tests applicables : 67/69 (chat-node-pool-gpu, mother-link, mother-link-v2, mother-metrics, mother-router, local-ollama, local-compute-router, gamma-agent, provider-router, ollama-stream, chat-policy, web). Les 2 échecs sont les défauts Windows préexistants de `web.test.mjs` (regex `\` et symlink EPERM), déjà présents sur develop sans ces changements.
- PR ouverte vers develop pour Alpha. Déploiement Cloud à coordonner avec Beta (aucune modification IONOS).

### Synthèse des blocages

- Gamma→Alpha : Alpha écoute sur IP LAN périmée (192.168.2.132:8767) — fix côté Alpha, admin requis.
- Beta→Gamma et Cloud→Gamma/Alpha : aucun accès (ports/credentials) — à coordonner.
- Arrêt d'Ollama non testable sans élévation (processus protégé).

## AI NETWORK FINAL (2026-12-03, suite PR #39)

- PR #39 @ d196e42 examinée (6 fichiers code/tests + doc) et **fusionnée** après CI verte (AI Lab/Link/Sonic). Les 2 échecs `web.test.mjs` **confirmés préexistants** sur develop 92f25cb (mêmes 2 tests, sans la PR).
- Fix inventaire : nœud tunnel 11435 non configuré masqué (`/api/ai/nodes` → seul `azoth-1`).
- Fix Windows : `configuredLinkTargets` acceptait mal les chemins absolus Windows (`C:/...`) → regex absolu portable. Tests mother-link 9/9.
- **Alpha corrigé sans sudo** : instance utilisateur Mother Link sur `100.67.97.17:8767` (mTLS, CN=node-001 SAN Tailscale, ClientCA=desktop-002, modèles mother/engineer/qwen3:8b avec digests). Service systemd inchangé sur IP LAN périmée.
  - **Commande exacte pour l'opérateur** (fix permanent côté service, sudo requis) :
    `sudo /usr/bin/mother-link identity -id node-001 -role server -host 100.67.97.17 -out /etc/mother-link/identity-ts && sudo sed -i 's#192.168.2.132#100.67.97.17#; s#"Cert": *"[^"]*"#"Cert": "/etc/mother-link/identity-ts/identity.crt"#; s#"Key": *"[^"]*"#"Key": "/etc/mother-link/identity-ts/identity.key"#' /etc/mother-link/node.json && sudo systemctl restart mother-link && sudo ss -tln | grep 8767`
- **Tests distribués indépendants** :
  - Alpha→Gamma : 49,0 tok/s, GPU Gamma 96 %, réponse « 2+2=4. » — OK.
  - Gamma→Alpha : `mother-qwen3-8b-ablit-q4km` → HTTP 200 done:true « 25 » (via /api/chat, node-001) ; `engineer-qwen2.5-coder-7b` → code tri bulle correct ; VRAM Alpha 0,8→6,2 Go pendant le calcul — OK.
- **Sélection distante depuis Mother Desktop** : `SUPERIA_MOTHER_LINK_TARGETS` configuré → `/api/ai/nodes` affiche `node-001 online (mother-link, 2 modèles)` à côté d'`azoth-1` ; chat routé `node: node-001`, réponse calculée sur Alpha.
- mTLS conservé partout (8767), Quant sur 8766 inchangé, aucune IA sur IONOS, aucune exposition publique.
