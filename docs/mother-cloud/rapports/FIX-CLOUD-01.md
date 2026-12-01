# RAPPORT FIX-CLOUD-01 — Mother Cloud / Coolify / First Contact

Date : 2026-12-01. Branche `feat/mother-cloud-coolify`.
Machine : ThinkPad Pop!_OS. Cible : VPS IONOS 87.106.53.52, domaine `mu-th-ur-6001.duckdns.org`.
Commit en échec analysé : `f73274c`. SHA de publication : voir §8 (fin de rapport).

## 1. Causes des trois erreurs (LOT 1)

| # | Symptôme | Cause | Statut |
|---|---|---|---|
| 1 | `lstat /components: no such file or directory` | Base Directory mal réglé dans Coolify | **Résolu côté config** : Base Directory `/components/mother-cloud`, Compose Location `/docker-compose.yml` (conservé, documenté dans `coolify-app.yml`) |
| 2 | `interpolating services.mother-relay.environment.SERVERURL: required variable WG_SERVERURL is missing` | `${VAR:?...}` sur secrets/vars → Coolify interpole le compose avec un build-time.env **sans secrets** | **Corrigé** : plus aucun `:?` ; défauts sûrs (`${VAR:-...}`) partout. Vérifié : `docker compose config` OK avec **zéro** variable posée |
| 3 | `runc create failed: can't get final child's PID from pipe: EOF` puis `Restarting (10x)` sur mother-core | `network_mode: service:mother-gateway` : quand le gateway est recréé/redémarré, le namespace réseau partagé est détruit sous le conteneur dépendant → runc ne retrouve pas le PID final. Hypothèse cohérente avec les 2 reproductions ; **corrigé architecturalement** (LOT 2) et vérifié localement (restart gateway → core reste Up, aucun EOF) | **Corrigé** |

Hypothèses écartées : montage du Caddyfile depuis le répertoire temporaire (contourné en embarquant le Caddyfile dans l'image gateway), ordre de démarrage (mother-init `service_completed_successfully` conservé), healthchecks (inchangés), limites de ressources (inchangées). Journaux Docker distants non disponibles (accès SSH toujours en attente opérateur) — à recouper après déploiement.

## 2. Corrections réalisées (LOT 2–6)

- **LOT 2** : suppression du partage de namespace. `mother-core` rejoint uniquement
  `mother-private` (internal), écoute `0.0.0.0` **dans son conteneur** (opt-in
  `MOTHER_ALLOW_NON_LOOPBACK=1` ajouté au core, refus loopback-only inchangé par défaut),
  **aucun port publié côté hôte**, pas de réseau public. Le gateway reste la seule entrée.
- **LOT 3** : image gateway reproductible `gateway/Dockerfile` (Caddyfile + entrypoint.sh
  embarqués). Le hash bcrypt est injecté au **runtime** par `sed` (les `$` du hash sont
  littéraux dans le remplacement sed ; `envsubst` aurait cassé). Refus de démarrer sans
  hash bcrypt valide (`^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$`) — testé. Aucun secret dans
  l'image/les logs. Port interne 8443 conservé. SSE : `flush_interval -1`. Host forcé vers
  `mother-core:3230` côté gateway (aucun en-tête client ne traverse). Core : allowlist
  `MOTHER_ALLOWED_HOSTS` (opt-in, testé 421 sinon).
- **LOT 4** : matrice des variables documentée dans `coolify-app.yml` (Buildtime / Runtime /
  Literal / Multiline). Publics build+runtime : `MOTHER_ALLOWED_HOSTS`, `MOTHER_RAG_LEXICAL_ONLY`,
  `WG_SERVERURL/PORT/PEERS`. Secrets runtime uniquement : `MOTHER_GATEWAY_BASIC_HASH`,
  `RESTIC_PASSWORD` (jamais Buildtime, jamais de défaut de mot de passe ; les entrypoints
  échouent proprement si absents — testé). Note : échapper `$$` si un secret transite par un
  fichier `.env` (compose interpole les fichiers .env — c'est ce qui a corrompu un hash lors
  d'un test local ; Coolify injecte les vraies variables d'env directement, non concernées).
- **LOT 5** : `mother-relay` → profil `vpn`, `restic-backup` → profil `backup`. Chemin
  critique = gateway + init + core + storage uniquement. Aucun port UDP publié, aucun
  changement pare-feu, autres apps Coolify inchangées.
- **LOT 6** : volumes `mother-vault` (ro), `mother-state`, `mother-backups`, `wg-config`
  conservés. `mother-init` chown idempotent (1000:1000 = user `node`). Persistance vérifiée
  après `down` (sans `-v`) + redeploy depuis un clone frais : marqueur de volume relu OK.
  Coffre documentaire **read-only** pendant la recette. Jamais de `down -v`.

## 3. Tests exécutés (LOT 7 — simulation Coolify locale, données synthétiques)

Clone frais dans `/tmp`, Base Directory `components/mother-cloud`, compose `docker-compose.yml`,
build avec `--env-file build-time.env` (publics uniquement, **aucun secret**) → OK.
Démarrage avec secret passé en variable d'env directe (comportement Coolify) → OK.

| Test | Résultat |
|---|---|
| Services obligatoires | gateway/core/storage **healthy**, init Exited(0) — aucun restart loop |
| `GET /healthz` via gateway (sans auth) | **200** |
| `/`, `/desktop`, `/api/modules` sans auth | **401** |
| `/desktop`, `/api/vaults` avec basic auth | **200** |
| `/sonic`, `/sonic/sonic-engine.html` avec auth | **200** (après correctif build-embedded.mjs, voir §7) |
| Mauvais mot de passe | **401** |
| Host forgé (`Host: evil.com`) via gateway | **401** (gateway force `Host: mother-core:3230`) |
| Core : ports publiés hôte | **aucun** (`docker port` vide) |
| Core depuis IP LAN | **refusé** |
| Restart gateway seul | core reste Up, gateway healthy, `/desktop` 200 — **plus de PID-from-pipe EOF** |
| Restart core seul | gateway OK, `/desktop` 200 après recovery |
| `down` (sans `-v`) + suppression répertoire source + redeploy depuis clone frais | 200, **volume `mother-state` persistant** (marqueur relu) |
| Profil `vpn` : relay | `wg0` up (clés masquées), aucun port UDP publié |
| Profil `backup` sans `RESTIC_PASSWORD` | refus propre : « RESTIC_PASSWORD absent — sauvegarde refusée » |
| Profil `backup` avec mot de passe (repo neuf) | init + backup + forget/prune + check → « no errors were found » |
| Gateway sans hash | refus propre : « MOTHER_GATEWAY_BASIC_HASH absent — démarrage refusé » |
| Suite unitaire core | **356/356 PASS** (avec les nouveaux opt-ins + tests network-security) |

## 4. Fichiers modifiés

- `components/super-ia/src/web/server.ts` + `tests/network-security.test.mjs` : opt-ins
  `MOTHER_ALLOWED_HOSTS` / `MOTHER_ALLOW_NON_LOOPBACK` (depuis étude RC3 44b317c)
- `components/mother-cloud/docker-compose.yml` : stack réécrite (voir §2)
- `components/mother-cloud/Dockerfile` : multi-stage node:22-bookworm-slim, sources copiées
- `components/mother-cloud/gateway/` : `Dockerfile`, `Caddyfile`, `entrypoint.sh` (Caddyfile.tpl supprimé)
- `components/mother-cloud/coolify-app.yml`, `.env.example`, `README.md`
- `.dockerignore` racine ; `components/mother-cloud/Dockerfile` : build Sonic via `node build-embedded.mjs` (sinon /sonic 404)
- `docs/mother-cloud/*` (COOLIFY-DEPLOYMENT, MOTHER-CLOUD-ARCHITECTURE, THREAT-MODEL, SECURITY.md, etc.),
  `docs/migration/mother-os-v2/ROADMAP-MOTHER-V2.md`, `CHANGELOG-V2.md`, `README.md`

## 5. Configuration Coolify exacte

Voir `components/mother-cloud/coolify-app.yml` (Base Directory, Compose Location, domaine,
matrice buildtime/runtime/secret). Résumé : Base Directory `/components/mother-cloud`,
compose `/docker-compose.yml`, domaine `mu-th-ur-6001.duckdns.org`, secrets
`MOTHER_GATEWAY_BASIC_HASH` + `RESTIC_PASSWORD` en **Runtime only**.

## 6. Liste finale des variables

Publiques build+runtime : `MOTHER_ALLOWED_HOSTS` (défaut `mother-core`), `MOTHER_RAG_LEXICAL_ONLY=1`,
`WG_SERVERURL` (défaut `wg.invalid`), `WG_SERVERPORT=51820`, `WG_PEERS=thinkpad,node-001,node-002`.
Secrets runtime : `MOTHER_GATEWAY_BASIC_HASH` (bcrypt, requis), `RESTIC_PASSWORD` (profil backup).

## 7. Anomalies restantes / hypothèses

- ~~`/sonic` 404~~ **RÉSOLU** : `sonic-engine.html` n'est produit que par `node build-embedded.mjs`
  (et non par `npm run build` = `vite build`). Dockerfile corrigé + `.dockerignore` racine
  (node_modules/dist/.git/.env jamais embarqués). Re-vérifié localement : `/sonic` et
  `/sonic/sonic-engine.html` → **200** avec auth, 401 sans, 10/10 requêtes stables.
- SSE (chat streaming) à travers Traefik : `flush_interval -1` côté gateway ; à valider avec
  un vrai chat lors de la recette distante (pas de modèle Ollama sur le VPS en recette).
- Certificat auto-signé actuellement présenté sur le domaine : remplacé par Let's Encrypt
  automatiquement via Traefik/Coolify une fois le domaine correctement routé (LOT 8) ;
  ne jamais désactiver la vérification TLS côté client de façon permanente.
- Journaux Docker du VPS toujours indisponibles (SSH en attente opérateur — clé
  `~/.ssh/id_ionos_mother` à installer). La cause #3 reste une hypothèse forte mais
  non confirmée par les logs serveur ; le changement d'architecture la rend caduque de toute façon.
- Mother Cloud **non déclaré opérationnel sur IONOS** : le déploiement distant reste à
  effectuer par l'opérateur (critère d'acceptation).

## 8. Publication

- Commits par lot sur `feat/mother-cloud-coolify` (voir `git log`), push sans force.
- SHA de tête publié : `c06a1c2` (docs FIX-CLOUD-01). Commits : 07d00f0 (opt-ins core), 7ff3b4a (stack), 5404a17 (fiche Coolify), c06a1c2 (docs+rapport).

## 9. Procédure de redéploiement (opérateur)

1. Coolify → app `mother-cloud` → vérifier Base Directory `/components/mother-cloud`,
   compose `/docker-compose.yml`, branche `feat/mother-cloud-coolify`.
2. Vérifier les variables (matrice §5) : secrets en Runtime only.
3. **Redeploy** (pas de `down -v`, volumes conservés).
4. Vérifier : 4 services obligatoires healthy, aucun `Restarting`, domaine
   `https://mu-th-ur-6001.duckdns.org/healthz` → 200 (via Traefik), `/desktop` → 401 sans
   auth, 200 avec.
5. Premier accès recette privé : `ssh -i ~/.ssh/id_ionos_mother -L 8443:127.0.0.1:8443 <user>@87.106.53.52`.

## 10. Procédure de rollback

- Coolify : redeploy du commit précédent (dernier recours `f73274c` — mais stack cassée,
  préférer le commit FIX-CLOUD-01 précédent). Les volumes sont conservés.
- Ou : retirer le domaine de l'app, arrêter les conteneurs, restaurer le coffre via restic
  si besoin (`docs/mother-cloud/BACKUP-RESTORE.md`). Jamais de suppression de volumes.
