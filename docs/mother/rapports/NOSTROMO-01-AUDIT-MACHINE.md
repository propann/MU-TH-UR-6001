# NOSTROMO-01 LOT 1 — Audit machine PC fixe Pop!_OS (2026-12-01 ~17h30)

## Inventaire réel (pid, RSS, port, rôle)

| pid | RSS | Port | Rôle | Décision |
|---|---|---|---|---|
| 533309 | 56 Mo | 3210 + **8765 (0.0.0.0)** | Production historique Obsidian (clone MU-TH-UR-6001) | **conservé** (autres machines / bridge) |
| 1235647 | 110 Mo | 3220 | Recette V2 (clone vibe, dist à jour NOSTROMO) | conservé (recette) |
| 1236912 | 72 Mo | 3230 | **Installation permanente** (`~/.local/share/mother-pop-os`) | conservé |
| 533308 | 24 Mo | 11434 | Ollama (modèles locaux) | conservé |
| 514369 | — | — | systemd `mother-link.service` (mTLS) | conservé |
| 296114 | 167 Mo | **8766 (127.0.0.1 + 192.168.2.132)** | Freqtrade/Quant historique (ftuser) | **conservé, non modifié** (aucun trading lancé par nous) |
| 1168083 | 130 Mo | aucun | **Doublon** : ancienne instance 3220 (clone obsidian-test) encore en vie sans port | **retrait réversible proposé** : `kill 1168083` (aucune donnée supprimée ; redémarrage possible via le clone) |
| 24875 | 107 Mo | — | codex app-server (session CLI) | hors Mother, conservé |
| — | — | 3000 (127.0.0.1) | propriétaire non identifié (hors processus visibles) | documenté, non touché |
| — | — | mounts FUSE | GoogleDrive SuperIA-Vault + Inbox (rclone) | conservé (source documentaire) |

## Retrait réversible préparé (LOT 1)

- Seul le doublon 1168083 est candidat au retrait : `kill 1168083` (SIGTERM, réversible). Aucun service Mother Link / Ollama / documentaire / 3210-8765 / 8766 arrêté.
- Aucune donnée supprimée. Aucun port libéré de force.
