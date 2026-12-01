# TASK-AUTHORIZATION — tâches distribuées (LINK-SECURITY-01, 2026-12-01)

File persistante (`createPersistentJobQueue`, JSON atomique 0600, bornée, reprise après interruption) + worker à gestionnaires enregistrés uniquement.

Contrôles qualifiés (14/14 PASS + tests mother-link-v2) :
- **Entrées strictes** : type = capacité déclarée (`inference`, `embedding`, `thumbnail`, `raw-develop`, `image-analysis`, `audio-render`, `backtest`) ; entrées = descripteurs/hash uniquement.
- **Anti-rejeu** : enqueue idempotent (même entrée → même job).
- **Émetteur authentifié** : `requestedBy` = identité vérifiée ; sélection machine par capacité + **permission** (`job:<cap>`) + ressources ; refus propre sinon (« Aucune machine autorisée » — testé).
- **Timeout** par tâche ; **annulation** ; **reprise** après crash ; états `queued/running/done/failed/cancelled` + journal (`log`).
- **Aucun shell** : le worker n'expose exec/spawn/child_process (asserté sur les sources).
- **Isolation** : aucune tâche n'accède au coffre ou aux secrets sans permission explicite ; les tâches photo reçoivent des descripteurs SHA256, pas des chemins arbitraires.
- **Résultat** : stocké avec le job, jamais perdu silencieusement (échec = état failed + erreur).
