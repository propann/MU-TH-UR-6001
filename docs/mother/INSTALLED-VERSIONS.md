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
