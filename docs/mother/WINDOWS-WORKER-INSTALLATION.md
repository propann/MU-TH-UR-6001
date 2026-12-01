# WINDOWS-WORKER-INSTALLATION (NOSTROMO-INFRA-01, 2026-12-01)

Kit : `install/windows/` (voir README.md). Commandes PowerShell directes dans le README.
Profils : `worker` (headless, défaut) / `workstation`. Install utilisateur
`%LOCALAPPDATA%\MotherNode`, idempotent, sans admin (sauf tâche planifiée/winget).
Vérifications : release SHA256 vs manifest, TLS strict, DPAPI, aucun port ouvert,
Ollama 127.0.0.1, Defender/pare-feu intacts. Lint Linux : `node install/windows/tests/lint-ps1.mjs` → OK (9 fichiers).
**Non qualifié physiquement** (machine Windows inaccessible depuis le ThinkPad) — qualification réelle à exécuter sur la machine avec `diagnose.ps1` + enrôlement + approbation + heartbeat + une tâche synthétique.
