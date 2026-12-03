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
