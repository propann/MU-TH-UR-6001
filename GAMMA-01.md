# GAMMA-01 — Qualification et adaptateur du nœud GPU Windows (mother-gamma)

Date : 2026-12-03. Branche : `feat/gamma-gpu-worker` (base `integration/nostromo-v2-unified` @ c822745).
Machine : AZOTH-1 (Windows 11 Professionnel, build 26300), nœud Tailscale `mother-gamma` (100.70.76.71).

## 1. LOT 1 — Connexion

- Tailscale 1.104.7 actif ; nœud renommé `mother-gamma` (100.70.76.71) via `tailscale set --hostname=mother-gamma`. **Aucune ACL modifiée.**
- Connectivité tailnet vérifiée : `mother-alpha` 100.67.97.17 (DERP fra, 59 ms), `mother-beta` 100.72.170.51 (direct 192.168.2.59:41641, 41 ms), `mother-cloud` 100.95.193.27 (DERP fra, 35 ms).
- Accès navigateur à Mother : gateway publique `https://mu-th-ur-6001.duckdns.org` (`/healthz` 200, le reste 401 sans credentials, TLS Let's Encrypt). Depuis ce poste, la sortie Internet directe est filtrée ; la gateway est joignable via la tailnet (mother-cloud:443/8000 répondent).

## 2. LOT 2 — Inventaire et qualification GPU

| Composant | Résultat |
|---|---|
| GPU | NVIDIA GeForce RTX 4060 Ti, 16380 MiB VRAM (16 Go), pilote KMD 621.14, CUDA UMD 13.5 |
| VRAM libre au repos | ~14 382 MiB libres / 1 728 MiB utilisés, 55–56 °C, 16–18 W |
| CUDA toolkit (nvcc) | non installé (runtime CUDA via pilote suffisant pour Ollama) |
| Ollama | 0.40.18, écoute **uniquement sur 127.0.0.1:11434**, 10 modèles installés (qwen3:8b/14b, qwen2.5-coder:7b/14b, embeddinggemma, modèles abliterated 4b/8b/9B/14B, VL 7b) |
| Python | 3.12.10 (`python`) et 3.13.14 (`py`) ; **PyTorch non installé** (non requis — Ollama embarque son runtime CUDA) |
| WSL2 / Docker | non installés |
| ComfyUI | absent |
| Node.js | v26.14.0 installé pendant la mission (winget, LTS) pour compiler/tester l'adaptateur |

### Inférences réelles mesurées (Ollama local, GPU)

| Modèle | Chargement | Génération | Débit | VRAM utilisée |
|---|---|---|---|---|
| huihui_ai/qwen3-abliterated:4b-v2 | 0,024 s (chaud) | 220 tok en 2,53 s | **87,1 tok/s** | 4 889 MiB, GPU 96 % |
| qwen2.5-coder:7b (froid) | 7,33 s | 70 tok en 1,38 s | **50,8 tok/s** | 9 561 MiB, GPU 95 %, 117 W |
| qwen2.5-coder:7b (via CLI `bench`) | 5,95 s | 33 tok en 0,60 s | **55,2 tok/s** | 6 099 MiB, 90 W |

Aucun gros modèle téléchargé, aucun composant fonctionnel réinstallé.

## 3. LOT 3 — Adaptateur Gamma (intégration Mother)

Fichiers ajoutés (réutilisation des contrats V06 existants, **aucun second ordonnanceur ni registre**) :

- `components/super-ia/src/link/gamma.ts` — cœur de l'agent nœud : identité (`IdentityStore` V06B), descripteur `MachineDescriptor` (capabilities.ts), charge CPU/GPU, heartbeat signé, worker typé consommant la `JobQueue` existante (jobs.ts). Tâches autorisées (allowlist) : `inference`, `embedding` uniquement ; tout autre type reste `planned` et n'est jamais exécuté.
- `components/super-ia/src/link/gamma-probes.ts` — sondes réelles Windows : `nvidia-smi` via `execFile` (binaire allowlisté, args fixes, jamais de shell), état Ollama **strictement loopback** (`assertLoopbackUrl` refuse 0.0.0.0/tout hôte public), charge CPU par échantillonnage.
- `components/super-ia/src/link/gamma-cli.ts` — CLI `status | run | bench` avec arrêt propre (SIGINT/SIGTERM → annulation de la tâche en cours).
- `components/super-ia/tests/gamma-agent.test.mjs` — 10 tests : **10/10 OK** (descripteur, loopback, worker réel contre stub Ollama loopback, annulation/arrêt, heartbeat sans clé privée, scan sécurité des sources, sondes réelles GPU/Ollama de cette machine, CLI réelle sous Windows). Suites existantes `mother-link-v2` + `mother-connect` : 6/6 OK (non-régression).

## 4. LOT 4 — Sécurité (vérifié par tests)

- Aucun shell distant/arbitraire : aucune `exec`/`spawn`/shell dans `gamma.js`/`gamma-cli.js` ; seule exécution de processus = `execFile("nvidia-smi", args fixes)`.
- Ollama jamais exposé : écoute 127.0.0.1:11434 confirmée (netstat) et le code refuse toute URL non-loopback.
- Communications privées authentifiées : identité ECDSA P-256 locale (clé privée 0600 sous `%USERPROFILE%\.mother\gamma`, jamais transmise), heartbeat V06B signé, appairage par invitation à usage unique côté serveur.
- Aucun secret dans Git : `git status` propre hors les 4 fichiers sources ; `.gitignore` couvre `dist/`, `node_modules/`, `.env`.
- Protections Windows inchangées ; aucune commande de trading touchée (Quant reste read-only/dry-run, hors périmètre).

## 5. LOT 5 — Commandes PowerShell (démarrage/arrêt propres)

```powershell
# Prérequis : Node LTS installé, dépôt cloné, build effectué
cd C:\Users\azoth\mother\components\super-ia
npm run build

# Statut du nœud (descripteur machine + état Ollama + heartbeat, JSON)
$env:MOTHER_GAMMA_HOME = "$env:USERPROFILE\.mother\gamma"
node dist\link\gamma-cli.js status

# Boucle de consommation des tâches V06 (Ctrl+C = arrêt propre avec annulation)
node dist\link\gamma-cli.js run

# Benchmark réel d'un modèle déjà installé (ne télécharge rien)
$env:MOTHER_BENCH_MODEL = "qwen2.5-coder:7b"
node dist\link\gamma-cli.js bench

# Ollama doit rester en loopback (ne jamais définir OLLAMA_HOST=0.0.0.0)
ollama list; ollama ps; nvidia-smi
```

## 6. Contrat de connexion (résumé)

Machine → serveur : heartbeat V06B (`/api/connect/heartbeat` sur le core Alpha) avec certificat d'identité + empreinte SHA256 épinglée ; appairage initial par invitation temporaire à usage unique + approbation explicite opérateur. Transport inter-machines : Tailscale (tailnet-only) et Mother Link mTLS 8766/8767 uniquement, jamais d'appel direct cross-machine ni d'exposition publique (Core 3210/3230, Ollama 11434, trading interdits).

## 7. SHA et limitations

- SHA du livrable : `e0ec30e511bc1db69196b0d6bb3d19916be69ae5` sur `feat/gamma-gpu-worker` (base c822745) ; SHA courant : `git rev-parse origin/feat/gamma-gpu-worker`.
- Limitations : PyTorch absent (inférence 100 % via Ollama) ; WSL2/Docker/ComfyUI absents ; accès Internet direct du poste filtré (gateway Mother joignable via tailnet uniquement) ; seuls les types `inference`/`embedding` sont opérationnels, les 5 autres capacités V06 restent `planned` ; le routage serveur (sélection de machine) reste côté core Alpha — Gamma n'ordonnance jamais.
