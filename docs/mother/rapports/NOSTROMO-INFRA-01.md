# RAPPORT NOSTROMO-INFRA-01 — Secure Network Expansion (ThinkPad, 2026-12-01)

Branche `feat/nostromo-infra-01` (base feat/nostromo-02 2a1dc1d).

## LOT 0 — Coordination
Fetch OK. Checkpoints : FIX-CLOUD-02 feat/fix-cloud-02 @ 5f27c99 ; NOSTROMO-02 feat/nostromo-02 @ 2a1dc1d ; fondation nostromo @ 560ff08 (c854a1e → 560ff08). Référentiel docs/nostromo-foundation relu. Travaux qualifiés repris, non recommencés.

## LOT 1 — Convergence et régressions (405 tests)
- **9 fail** : tous `ERR_MODULE_NOT_FOUND: sharp` (Darkroom 60–65, V15 formats/EXIF/import 226–228) — dépendances natives photo absentes du ThinkPad. **Préexistants** (vérifié par stash sur la base propre : 9 fail identiques sans mes changements).
- **7 skipped** : mêmes dépendances, skips explicites (« sharp non installé », « libraw-wasm absent »).
- Aucun test neutralisé. Après `npm install --no-save sharp` (node_modules uniquement, package.json/lock inchangés) : **405/405 PASS, 0 fail, 0 skipped** — identique à la Workstation. Conclusion : aucune régression de code ; écart = environnement (deps natives), résolu.

## LOT 2 — Recette Cloud (script livré)
`components/mother-cloud/qualify-remote.mjs` : TLS strict, auth/refus, CSP unique, assets,
Sonic, API, télémétrie, SSE, Host forgé, core non exposé. Credentials locaux 0600/env uniquement.
Exécuté sans credentials : **4/4 PASS** (TLS valide LE, healthz 200, Host forgé 503, :3230 fermé).
Recette complète avec credentials après redéploiement de feat/fix-cloud-02 par l'opérateur.

## LOT 3 — Mother Link réel
Mécanismes qualifiés (14/14 PASS, LINK-SECURITY-01). Cloud→Workstation réel : en attente
credentials cloud + appairage du PC fixe — procédure prête (SECURE-ENROLLMENT.md).

## LOT 4 — Télémétrie réelle (fait)
`GET /api/telemetry/status` → MachineStatus/ConnectionStatus/ServiceStatus/StorageStatus/
CapabilityStatus mesurés réellement ; `POST /api/telemetry/events` → validation contrat,
anti-doublon 409, SecurityEvent unverified/LLM → 422. Tests 8/8 PASS ; suite **405/405 PASS**.

## LOT 5/6 — Kit Windows (fait, non qualifié physiquement)
`install/windows/` : 8 scripts PS + MotherNode.psm1 + README + lint Linux (`tests/lint-ps1.mjs`,
9 fichiers OK). Profils worker/workstation, DPAPI, SHA256, rollback, aucun port ouvert,
Ollama 127.0.0.1, TLS strict. **Machine Windows non testée physiquement** (inaccessible) —
commandes opérateur fournies, qualification à faire sur place.

## LOT 7 — Docs
docs/mother/ : WINDOWS-WORKER-INSTALLATION.md, WINDOWS-GPU-CAPABILITIES.md,
SECURE-ENROLLMENT.md, CLOUD-REMOTE-QUALIFICATION.md + ce rapport.

## Observation réseau (2026-12-01 ~20:30 UTC)
Cloud temporairement non répondant en HTTPS (443 : TCP ouvert, handshake en timeout) tandis que
Coolify core :8000 = 200 et Traefik :80 répond (404) — compatible avec un redéploiement opérateur
en cours (feat/fix-cloud-02). À re-vérifier : `node components/mother-cloud/qualify-remote.mjs`.
Aucun service IONOS modifié depuis le ThinkPad.
