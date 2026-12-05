# MOTHER-INSTALLED-INVENTORY — PC fixe Pop!_OS (Xeon E5-2690 v3 · RTX 3060 Ti)

Date : 2026-12-01 · Branche : `workstation/pop-os-v2` · Branche V15B publiée : `feat/mother-v2-photo-raw-engine` @ `992dfaf`

## Instances et services réels (mesurés le 2026-12-01 ~14:00)

| Instance | Port | PID / service | Rôle | État |
|---|---|---|---|---|
| Historique Obsidian | 3210 (+8765) | pid 533309, clone `MU-TH-UR-6001` | Production historique — **inchangée** | actif, non modifié |
| Recette V2 | 3220 | pid 1168083, clone `MU-TH-UR-6001-vibe` | Instance de recette | actif |
| **Installation permanente PC fixe** | **3230** | `~/.local/share/mother-pop-os` (processus géré, id `process-8b479d12bb9d-09e036c2f657ffb76b21fd66`) | Mother OS V2 packagé, sans dépôt Git | **actif — version V15B + LOT 4/5 pop-os** |
| Ollama | 11434 | pid 533308 | Modèles locaux | actif (eye-qwen2.5-vl-7b, engineer-qwen2.5-coder-7b, mother-qwen3-8b, qwen3.5:0.8b, huihui…, embeddinggemma) |
| Mother Link | systemd `mother-link.service` | pid 514369 | Nœud IA local mTLS | actif, non modifié |
| Google Drive FUSE | — | `home-azoth-GoogleDrive-SuperIA\x2dVault.mount` / `...Inbox.mount` (rclone FUSE, rw) | Source documentaire de référence | monté |

## Installation permanente (3230)

- **Chemin** : `/home/azoth/.local/share/mother-pop-os/{bin,lib,etc,share,var}`
- **Binaire** : `lib/dist/index.js` (Node **v22.23.4**, `node:sqlite` OK)
- **Données** : `var/lib/mother` (préservées entre mises à jour ; sauvegardes `mother-pop-os.bak-<ts>`)
- **Lanceurs** : `~/.local/bin/mother-start.sh` (idempotent : « Port 3230 déjà occupé — rien à faire. »), `mother-stop.sh`
- **Raccourci menu** : `~/.local/share/applications/mother-pop-os.desktop` → http://127.0.0.1:3230/desktop
- **Autostart** : `~/.config/autostart/mother-pop-os-user.desktop`
- **URL** : **http://127.0.0.1:3230/desktop**
- **Ancienne instance 3230** : remplacée (tournait depuis un staging `/tmp/mother-thinkpad-stage`, modules « planned » — obsolète). Raccourci `mother-thinkpad.desktop` retiré de ce poste.
- **Coffre monté** : `SuperIA-Vault (GoogleDrive)` → `/home/azoth/GoogleDrive/SuperIA-Vault`, **read-only**, coffre par défaut (id `vault-9047cc5cd151`)
- **Dépendances natives embarquées** : sharp + libraw-wasm (dans `lib/node_modules`), exiftool 13.11 embarqué (voir NATIVE-DEPENDENCIES.md)

## Versions

- Mother core : `0.20.0` (paquet installé, sans dépôt → SHA Git non embarqué, mode affiché « paquet installé »)
- Go : **1.27.4** (`components/mother-link` build + tests OK)
- Node : **v22.23.4**
- Tag de référence : `v2.0.0-rc.2` ; V15B au-delà (`992dfaf`)
