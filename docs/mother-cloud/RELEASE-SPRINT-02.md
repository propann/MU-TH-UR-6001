# RELEASE SPRINT-02 — package de déploiement IONOS (préparé 2026-12-03)

Autorisation opérateur reçue pour : **Asset Store, Sonic Studio, Mother Watch, Command Arcade**.
Migration Memory : autorisation distincte requise (non incluse).

## SHA de release
- `develop` @ **d8e74c1** (avant PR #35, qui ne change que les métadonnées de build) — CI 9/9 verte (ai, sonic, coordinator, windows-desktop, package-linux, package-windows, qualification, core, console).
- Après merge de #35 : utiliser le SHA de develop résultant (build-info injecte MOTHER_BUILD_SHA).
- Image prouvée localement : `docker build -f components/mother-cloud/Dockerfile` → **RC=0**, image `mother-cloud-core:release-d8e74c1` testée en conteneur : `/healthz` 200, `/desktop` 200, `/sonic` 200 (sonic-engine.html 1 116 836 o), `/arcade` 200.

## État production actuel (vérifié depuis l'extérieur, 2026-12-03)
- `https://mu-th-ur-6001.duckdns.org/healthz` → **200 OK**
- `/` → 302 (redirection racine vers le Desktop)
- `/desktop` sans auth → **401** (authentification active)
- Dernier SHA déployé connu : 922c1f2 (release 0f2a65c annoncée).

## Procédure de déploiement (UI Coolify, app ID 8 — inchangée)
1. **Sauvegarde avant déploiement** (opérateur, côté IONOS) : snapshot VPS hebdo + `restic backup` du volume `mother-vault` + copie des volumes `mother-state`/`mother-backups` (jamais de `down -v`).
2. Coolify → app `mother-cloud` (ID 8, UUID y114azzk2mof33m88id7qfaj) → **Source** : branche `develop`, Base Directory `/components/mother-cloud`, Compose `/docker-compose.yml`, domaine `mu-th-ur-6001.duckdns.org`.
3. Build args : `MOTHER_BUILD_SHA=<SHA develop déployé>`, `MOTHER_BUILD_BRANCH=develop` (PR #35) → `/healthz` exposera ce SHA.
4. Variables runtime selon COOLIFY-DEPLOYMENT.md (secrets `MOTHER_GATEWAY_BASIC_HASH`, `RESTIC_PASSWORD` en Runtime only, jamais Buildtime).
5. **Deploy** (jamais `down -v`). Les volumes `mother-vault` (ro), `mother-state`, `mother-backups`, `wg-config` sont conservés.
6. Vérifications post-deploy : gateway/core/storage healthy (pas de `Restarting`) ; `https://mu-th-ur-6001.duckdns.org/healthz` → 200 avec `build.sha` = SHA déployé ; `/desktop` → 401 sans auth, 200 avec basic auth ; outils : `/sonic`, `/arcade`, modules asset-store/mother-watch actifs.

## Invariants à préserver
- Label `traefik.docker.network=coolify` (test de non-régression dans components/mother-cloud/tests/).
- Volumes persistants nommés inchangés ; projet Coolify ID 8 unique ; domaine inchangé.
- Aucune IA sur IONOS (aucun Ollama/11434) ; Ollama loopback uniquement côté postes.
- Ports : 8766 = Quant (loopback), 8767 = Mother Link mTLS — entériné dans NOSTROMO-NETWORK.md.

## Rollback
Redeploy du SHA précédent via Coolify (volumes conservés) ; restauration coffre selon `docs/mother-cloud/BACKUP-RESTORE.md`. Ne jamais supprimer de volumes.

## URLs de recette utilisateur (post-déploiement)
- Desktop (auth requise) : `https://mu-th-ur-6001.duckdns.org/desktop`
- Sonic Studio : `https://mu-th-ur-6001.duckdns.org/sonic`
- Command Arcade : `https://mu-th-ur-6001.duckdns.org/arcade`
- Asset Store / Mother Watch : via le Desktop (sections ASSET STORE / WATCH)

## Accès opérateur recette privée
`ssh -i ~/.ssh/id_ionos_mother -L 8443:127.0.0.1:8443 <user>@87.106.53.52` (clé non disponible côté agent — opérateur).

## Limites
- Aucun jeton API Coolify ni accès SSH IONOS côté agent (audit IONOS-AUDIT) : le clic « Deploy » et les sauvegardes VPS sont à faire côté opérateur. Tout le reste (build image, config, vérifications externes, recette locale) est qualifié ici.
