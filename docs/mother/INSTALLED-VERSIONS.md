# INSTALLED-VERSIONS — PC fixe Pop!_OS (2026-12-01 ~18h)

| Élément | Version / SHA | Emplacement |
|---|---|---|
| Branche courante | `feat/mother-nostromo-foundation` @ `f4bfc70` | clone `/home/azoth/MU-TH-UR-6001-vibe` |
| Installation permanente 3230 | paquet autonome, bundle `index-BLaeB3gC.js` (NOSTROMO), données 719 docs indexés | `~/.local/share/mother-pop-os` |
| Recette 3220 | dist du clone (même branche) | `components/super-ia/dist` |
| Historique 3210/8765 | clone `MU-TH-UR-6001` (service user `superia-web.service`, pid 533309) | inchangé |
| Node | v22.23.4 | `~/.local/bin/node` |
| Go | 1.27.4 | mother-link |
| ExifTool | 13.11 (user-local) | `~/.local/bin/exiftool` |
| Ollama | 0.40.16, port 11434 | pid 533308 |
| Mother Link | systemd `mother-link.service`, LAN 8767 | pid 514369 |
| Quant/Freqtrade | conteneurs docker (8766/8787/8790) + pid 296114 | **non modifiés** |
| Moteur RAW | libraw-wasm 1.6.0 (npm) + natif prioritaire via `MOTHER_LIBRAW_BIN` | — |

Rollback testé : arrêt propre → restauration depuis `.bak-1796144900` → 200 OK → restauration version courante. 8 sauvegardes `.bak-*` conservées.

## Inventaire physique (2026-12-03, DELIVERY SPRINT 02)

| Rôle | Matériel | GPU | IP Tailscale |
|---|---|---|---|
| ALPHA (ce poste, PC fixe Xeon Linux) | Xeon | RTX 3060 Ti 8 Go | 100.67.97.17 (mother-alpha) |
| BETA | ThinkPad E14 | iGPU | 100.72.170.51 (mother-beta) |
| GAMMA | bi-Xeon E5-2680 v4 | RTX 4060 Ti 16 Go | 100.70.76.71 (mother-gamma) |
| OMARCHY | double amorçage Linux **sur le même matériel que GAMMA** | (idem) | 100.87.191.72 (offline) |
| CLOUD | IONOS VPS 87.106.53.52 | aucun (règle IA) | 100.95.193.27 (mother-cloud) |

**Règle de comptabilisation** : Gamma et Omarchy partagent le même châssis — **une seule ressource physique**, deux systèmes. Total ressources physiques : 4 (Alpha, Beta, Gamma/Omarchy, Cloud).

## Versions au 2026-12-03 (DELIVERY SPRINT 02)

| Poste | Version | SHA | État |
|---|---|---|---|
| Recette 3250 (ce poste) | develop | `521f101` (build propre, dirty=false) | active, outils qualifiés |
| Production locale 3230 | paquet autonome installé | SHA inconnu (install non-Git, non attribué) | **préservée, non modifiée** |
| Cloud IONOS | release 0f2a65c annoncée | dernier SHA connu 922c1f2 | healthz 200, /desktop 401 sans auth |
| develop (Git) | — | `d8e74c1` | CI 9/9 verte |

Mise à jour locale préparée : recette 3250 reconstruite depuis un clone propre de develop à chaque qualification ; la production 3230 n'est remplacée qu'après validation du coffre canonique (rollback : 8 sauvegardes `.bak-*` conservées).
