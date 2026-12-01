# Kit Windows Mother Node (NOSTROMO-INFRA-01)

Kit d'installation **utilisateur** pour la machine Windows (Ryzen 7 7700 / RTX 4060 Ti).
Aucun droit administrateur requis pour l'installation ; la tâche planifiée est
enregistrée au niveau utilisateur. **Aucun port ouvert**, Defender et pare-feu
intacts, Ollama reste sur 127.0.0.1, secrets en DPAPI, connexions **sortantes HTTPS
uniquement** vers Mother Cloud (`https://mu-th-ur-6001.duckdns.org`).

## Fichiers

| Fichier | Rôle |
|---|---|
| `install.ps1` | installation idempotente (détection Node/Ollama/GPU, identité, enrôlement, capacités, autostart) |
| `start.ps1` / `stop.ps1` | démarrage (arrière-plan ou `-Run`) / arrêt |
| `status.ps1` | état RÉEL (processus, identité, empreinte, capacités, cloud) |
| `diagnose.ps1` | diagnostic complet (versions, GPU/VRAM, modèles Ollama, logs, test TLS) |
| `update.ps1` | mise à jour vérifiée SHA256 + sauvegarde rollback |
| `rollback.ps1` | retour à la version sauvegardée |
| `uninstall.ps1` | désinstallation propre (`-KeepData` pour conserver) |
| `MotherNode.psm1` | module partagé |
| `tests/lint-ps1.mjs` | lint PowerShell exécutable depuis Linux (`node tests/lint-ps1.mjs`) |

## Commandes opérateur (PowerShell, depuis ce dossier)

```powershell
# Installation worker headless + enrôlement (token fourni par l'opérateur, saisi localement)
.\install.ps1 -CloudUrl "https://mu-th-ur-6001.duckdns.org" -EnrollmentToken "<token-invitation>" -Profile worker
# Approuver la machine côté nœud d'accueil (ThinkPad/Core) :
#   POST /api/connect/machines/<machineId>/approve
.\status.ps1        # état réel
.\diagnose.ps1      # diagnostic
.\update.ps1 -ReleaseUrl "https://…/mother-node-<version>.zip"   # MAJ vérifiée SHA256
.\rollback.ps1      # retour arrière
.\stop.ps1          # arrêt
.\uninstall.ps1     # désinstallation
```

Étapes nécessitant éventuellement des droits admin : création de la tâche planifiée
(sinon démarrage manuel), installation de Node via winget (`-AllowInstallNode`).

## Profils

- **worker** (défaut) : headless, heartbeats + file de tâches via sorties HTTPS, capacités
  déclarées réellement (`llm.inference`, `embedding.generate` si Ollama+modèles,
  `gpu.render` si NVIDIA ≥ 8 Go VRAM).
- **workstation** : worker + Desktop facultatif.

## Sécurité

Pas de clé privée dans Git ni en clair (DPAPI), TLS jamais désactivé, aucune écoute
réseau, aucun shell distant arbitraire (worker = gestionnaires enregistrés uniquement).
La machine Windows n'est **pas qualifiée physiquement** depuis le ThinkPad : kit
reproductible + lint fourni, qualification réelle à faire sur la machine.
