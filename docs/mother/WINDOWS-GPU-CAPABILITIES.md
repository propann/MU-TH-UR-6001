# WINDOWS-GPU-CAPABILITIES (NOSTROMO-INFRA-01, 2026-12-01)

Détection : `Get-CimInstance Win32_VideoController` → nom, VRAM (Mo), driver.
Capacités déclarées UNIQUEMENT si réellement disponibles (noms existants) :
- `llm.inference`, `embedding.generate` : si Ollama installé ET ≥1 modèle listé.
- `gpu.render` : si NVIDIA avec VRAM ≥ 8192 Mo (RTX 4060 Ti = 8/16 Go → oui).
- Jamais de `raw-develop`/`photo` sans les moteurs installés (pas sur le VPS, pas par défaut sur Windows).
Routage : le worker ne traite que les tâches de ses capacités + permissions (`job:<cap>`),
sélectionnées côté registre ; aucun shell, entrées = descripteurs/hash uniquement.
