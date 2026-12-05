# LEGACY-DECOMMISSION — PC fixe (propositions réversibles, 2026-12-01)

Rien n'a été arrêté sans validation. Aucune donnée supprimée.

| Élément | État | Action proposée | Rollback |
|---|---|---|---|
| pid 1168083 — ancienne instance 3220 (clone obsidian-test, sans port) | doublon | `kill 1168083` (SIGTERM) | relancer depuis le clone si besoin |
| `/tmp/mother-thinkpad-stage*` (staging ancien 3230) | obsolète | archiver : `tar -czf /tmp/mother-thinkpad-stage.archive.tgz /tmp/mother-thinkpad-stage*` puis supprimer | désarchiver |
| `/tmp/mother-link-rc4-*` (binaires RC4) | obsolète | conserver (artefacts release) ou déplacer dans `archives/` | — |
| port 3000 (127.0.0.1) | propriétaire non identifié | ne pas toucher | — |
| `superia-web.service` (user, 3210/8765) | historique actif | **conserver** (bridge autres machines) | — |
| `mother-link.service`, Ollama, docker Quant (8766/8787/8790), mounts FUSE | actifs protégés | **conserver** | — |

Validation opérateur requise avant toute désactivation incertaine.
