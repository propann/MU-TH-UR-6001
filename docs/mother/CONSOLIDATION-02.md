# CONSOLIDATION-02 — Registre des correctifs de consolidation (2026-12-03)

Branche : `integration/nostromo-v2-unified` (aucune branche dédiée pour les hotfixes).

## CLOUD-HOTFIX-01 — Traefik docker network (2026-12-03)

### Diagnostic réel IONOS (fourni)
App Coolify ID 8, commit déployé 5f27c99. DNS + Let's Encrypt + TLS 1.3 OK. Timeout HTTP
après négociation TLS. Le gateway appartient à 3 réseaux Docker ; Traefik résolvait son IP
sur `mother-private` (inaccessible depuis Traefik) faute de label `traefik.docker.network`.

### Correctif
`components/mother-cloud/docker-compose.yml` — label ajouté sur `mother-gateway` :
```yaml
    labels:
      - "traefik.docker.network=coolify"
```
- **Compatibilité locale préservée** : le label est inerte sans Traefik (compose local inchangé).
- **Non-régression** : `components/mother-cloud/tests/traefik-network-label.test.mjs`
  (4/4 OK) vérifie la présence du label, l'absence de `mother-private` dans les labels Traefik,
  l'auth runtime `MOTHER_GATEWAY_BASIC_HASH` et le bind `127.0.0.1:8443` inchangés, et qu'aucun
  autre service ne porte ce label. `docker compose config` valide (label rendu
  `traefik.docker.network: coolify`).
- Contraintes respectées : pas de nouveau réseau Traefik vers mother-private, auth préservée,
  aucun changement DNS/certificat/volumes, aucune nouvelle app Coolify.

### Procédure de mise à jour de l'app Coolify existante (opérateur)
1. Mettre à jour la branche source de l'app ID 8 vers `integration/nostromo-v2-unified`
   (Base Directory `/components/mother-cloud` inchangé) — **redéploiement in-place de l'app
   existante**, aucune création d'application.
2. Vérifier que les variables runtime existantes sont intactes (dont `MOTHER_GATEWAY_BASIC_HASH`,
   jamais en buildtime). Aucun changement de volumes.
3. Déployer, puis vérifier depuis l'extérieur :
   `curl -sI https://mu-th-ur-6001.duckdns.org/healthz` → 200 (healthz public) ;
   `curl -sI https://mu-th-ur-6001.duckdns.org/` → 401 (auth préservée) ;
   plus de timeout après négociation TLS.
4. Rollback : redéployer le commit précédent (5f27c99) sur la même app ID 8.

**Aucun déploiement effectué par l'agent** — en attente de validation opérateur.

## CLOUD-RECOVERY-01 — Réparation production IONOS (2026-12-03)

### Cause racine (confirmée)
Le conteneur `mother-gateway` était sur 3 réseaux (coolify 10.0.1.9, app 10.0.2.4,
mother-private 10.0.4.2) sans label `traefik.docker.network` → Traefik choisissait
10.0.4.2 (inaccessible) : timeout après négociation TLS.

### Correction réellement appliquée (autorisation opérateur)
- Sauvegarde initiale : `/root/cloud-recovery-01-backup-1796280332` (compose, .env, gateway,
  inspects, images, volumes — perms 600/700).
- Label `- traefik.docker.network=coolify` ajouté dans le bloc `mother-gateway` du compose
  déployé `/data/coolify/applications/y114azzk2mof33m88id7qfaj/docker-compose.yaml`,
  `docker compose config` validé, puis recréation ciblée :
  `docker compose up -d --no-deps mother-gateway` (image réutilisée, core/storage intacts).
- **Durabilité** : le label est dans le dépôt canonique @ 6e9ec86 → tout prochain déploiement
  Coolify depuis `integration/nostromo-v2-unified` conserve le correctif (réconciliation OK).
- SHA production : 5f27c99 (inchangé) + correctif label.

### Résultats mesurés (depuis Beta et depuis IONOS)
- DNS → 87.106.53.52 ; HTTP → 302 vers HTTPS ; TLS 1.3, certificat valide (verify 0).
- HTTPS sans auth → **401 en 0,5 s** (plus de timeout) ; avec auth → **200 en 1,3 s**.
- Gateway healthy (recréé), core/storage healthy (35 h, non touchés), 3230 non exposé publiquement.
- Chromium réel sur `https://mu-th-ur-6001.duckdns.org/desktop` : « Mother Desktop » affiché,
  JS/CSS 200, captures `cloud-root.png` / `cloud-desktop.png`. Non bloquant : `/api/chat/models`
  503 (Ollama local Alpha, pas de cloud) et favicon 404.

### Régressions production constatées (version 5f27c99)
`/desktop` 200, **`/desktop/` 403**, `/sonic` 200, **`/arcade/` 404**. La convergence corrige
`/desktop/` (desktop-restore-01) ; `/arcade` relève des travaux cloud-canonical-desktop (autres agents).
**Aucune migration applicative déployée** — production conservée réparée en attendant la qualification.

### Audit sécurité read-only (anomalies inscrites, non modifiées)
- Ports publics ouverts : 22, 80, 443, **8000 (UI Coolify), 6001, 6002** ; 8080/3230/8443 fermés.
- `PermitRootLogin yes` (clé uniquement, PasswordAuthentication no) — anomalie connue.
- `.env` de l'app en **644** alors qu'il contient des secrets runtime — à passer en 600 (opérateur).
- `/data/coolify/backups` vide, aucun cron restic root — politique de sauvegarde à rétablir.

### Rollback
Restaurer `/root/cloud-recovery-01-backup-1796280332/docker-compose.yaml` puis
`docker compose up -d --no-deps mother-gateway`, ou redéployer le commit 5f27c99 via Coolify ID 8.
Volumes non touchés ; autres applications non modifiées.

## CLOUD-HARDENING-01 — Durcissement IONOS (2026-12-03)

### LOT 1 — Secrets
- `.env` app ID 8 : 644 → **640 root:9999** (Coolify tourne en uid/gid 9999 ; lecture vérifiée OK pour 9999, refusée pour les autres). Le répertoire `applications/` est monté rw dans le conteneur Coolify.
- Scan Git : aucune valeur de secret dans l'historique ni les docs.

### LOT 2 — Sauvegardes (vérifiées)
- Archive `/data/coolify/backups/cloud-hardening/mother-backup-20261203-065259.tar.gz` :
  volumes mother-state / mother-vault / wg-config + config app (compose, .env, gateway) + digests images.
- Intégrité : `SHA256-*.txt` (vérifié OK). Rotation : garde 7 archives. Perms 600, dir 700.
- **Restauration qualifiée en isolé** (`/tmp/restore-test`) : sha256 OK, volumes byte-identiques (15 fichiers), config restaurée — données réelles non touchées.
- **Copie hors serveur** : `/home/azoth/backups-ionos/` sur Beta (sha256 identique 28834e6d…).

### LOT 3 — Plan réseau (à présenter à l'opérateur, AUCUN changement appliqué)
Constat : UFW autorise 22/80/443/8000 ; docker-proxy écoute 0.0.0.0 sur **8000, 6001, 6002, 8080** (6001/6002/8000 joignables publiquement ; 8080 filtré). 13 règles NAT Docker.
Plan proposé : réserver 8000/6001/6002/8080 au réseau Tailscale — `ufw allow in on tailscale0` puis `ufw deny 8000,6001,6002,8080/tcp` (hors tailscale0), après vérification que Coolify Realtime (6001/6002) reste joignable via Tailscale pour l'admin. Rollback : supprimer les règles dans l'ordre inverse. Ne jamais fermer 22 avant d'avoir prouvé l'accès admin Tailscale.

### LOT 4 — Autonomie Cloud / IA locales
- `/api/chat/models` → 503 car le core cloud interroge Ollama en loopback (absent côté cloud) — état réel, non simulé.
- Moteurs réels : Beta 11434 (4 modèles, en ligne), Alpha 11434 loopback. Contrat existant : pont cloud `Caddyfile.cloud-bridge` → `https://mother-alpha.tail872a97.ts.net` (Serve 443, tailnet-only) — aucune nouvelle passerelle nécessaire ; Ollama jamais exposé sur Internet.
- Desktop reste pleinement navigable IA hors ligne (qualifié en Chromium sur le domaine).

### LOT 5 — Livraison (préparée, non déployée)
- SHA qualifié cible : branche canonique `integration/nostromo-v2-unified` (label Traefik présent, tests 4/4) ; production actuelle 5f27c99 + label.
- Procédure in-place app ID 8 : changer la branche source → redeploy → checks (volumes identiques, auth 401/200, /desktop 200, assets 200) ; rollback = redeploy 5f27c99. La convergence (mother-functional-v2) n'est PAS déployée tant qu'elle n'est pas qualifiée.

## CLOUD-DESKTOP-RELEASE-01 — Desktop canonique sur le domaine (2026-12-03)

### Diagnostic
- La racine `/` servait la page legacy « Azoth IA » (titre Azoth IA) ; le nouveau Desktop n'était servi que sur `/desktop`.
- `feat/cloud-canonical-desktop` faisait le redirect racine mais supprimait le label Traefik et changeait le nom de projet (risque volumes) → non déployable tel quel.

### Correctifs intégrés sur la canonique (SHA déployé : 922c1f2)
1. `d0f05e2` : Caddyfile gateway — `redir / /desktop/ 302` après basic_auth (auth conservée : contenu 401 sans auth).
2. `0c3fa75` : Dockerfile — `npm run build` avant `build-embedded.mjs` (sinon build image en échec).
3. `922c1f2` : `build-embedded.mjs` — `base:'/'` forcée (base '/sonic/' de la canonique cassait la résolution des assets).
- Label `traefik.docker.network=coolify` conservé (vérifié sur le conteneur déployé).

### Déploiement (app Coolify ID 8 existante, in-place)
- Sauvegarde pré-release : `mother-backup-pre-release-20261203-065941.tar.gz` (volumes + config).
- Build images `…_mother-core:922c1f2` + `…_mother-gateway:922c1f2` depuis clone @ 922c1f2 ; tags du compose déployé mis à jour ; `docker compose up -d` (mêmes volumes, même projet).
- Conteneurs : gateway + core healthy sur :922c1f2 ; storage non touché.

### Vérification réelle
- `/` → 302 `/desktop/` (après auth) ; `/desktop` et `/desktop/` → 200 « Mother Desktop » ; `/sonic` 200 ; `/healthz` 200 ; sans auth → 401 sur tout le contenu.
- Chromium public : racine → `/desktop/`, titre « Mother Desktop », **Command Deck visible**, capture `cloud-after-desktop.png` (avant : `cloud-root.png` « Azoth IA »). 404 cosmétiques restants : 2 icônes `/desktop/icons/*.svg`.

### Rollback
Redéployer les tags `:5f27c9984ca2…` dans le compose + `docker compose up -d`, ou restaurer la sauvegarde pré-release. Réconciliation : le prochain déploiement Coolify depuis la branche canonique produira le même résultat (label + redirect présents dans la source).

## FLEET-01 — Qualification flotte distribuée (2026-12-03)

### 1. Identités persistantes (Tailscale, vérifiées depuis Beta et Cloud)
- mother-alpha 100.67.97.17 (Pop!_OS) · mother-beta 100.72.170.51 (ThinkPad) ·
  mother-cloud 100.95.193.27 (IONOS web-01) · mother-gamma 100.70.76.71 (Windows, en ligne) ·
  omarchy 100.87.191.72 (offline). Même tailnet tail872a97.ts.net, compte 000.enzo.000@.

### 2–4. Mécanismes et états réels (depuis le domaine, auth)
- `/api/modules` 200 (20 modules actifs) ; `/api/ai/nodes` 200 ; `/api/ai/metrics` 200 ;
  `/api/system/overview` 200 ; `/api/connect/status` 200 (Mother Connect) ; Mother Link mTLS
  existant (contrat V06, pas de nouveau protocole).
- `/api/ai/nodes` côté cloud indique Pop!_OS/Windows `online:false` car le core cloud sonde
  Ollama en loopback — état réel, non fictif.

### 5–7. Moteurs IA et inférence réelle
- Depuis Cloud : ping beta OK (direct, 45 ms) ; `https://mother-alpha.tail872a97.ts.net/api/chat/models`
  → **401** (transport OK, auth appliquée, moteur joignable via Serve tailnet-only).
- Ollama alpha/beta en loopback : **bloqués depuis le réseau** (conforme, jamais exposés sur Internet).
- Moteur local Beta : 4 modèles réels (qwen2.5:3b, gemma2:9b, deepseek-r1:14b, qwen2.5-coder:14b) ;
  inférence SSE réelle → réponse « OK » (node pop-os).
- `/api/chat/models` sur le domaine Cloud → **503 : aucun moteur local côté cloud** (comportement
  correct). La chaîne cloud→Alpha pour le chat passe par le pont cloud (Caddyfile.cloud-bridge,
  périmètre ChatGPT) ; l'infférence authentifiée vers Alpha reste une action opérateur (credentials).

### 8. Basculement
- Modèle inexistant → erreur explicite `model '...' not found` (aucune donnée fictive).
- Moteur local indisponible (cloud) → 503 explicite.

### 9–10. Memory et persistance (réels)
- Cloud (domaine) et recette Beta : `schemaVersion 2`, vault memory — cohérent.
- Écriture sur le domaine → 201 ; fichier retrouvé dans le volume
  `…_mother-state/_data/docs/fleet01-test.md` avec sha256 identique à la réponse API (accb4a02…).

### 11–12. Reconnexions / autonomie Cloud
- Desktop Cloud entièrement navigable moteurs IA hors ligne (qualifié Chromium, /api/chat/models 503 affiché comme tel).
- Reconnexion Tailscale : nœuds beta/cloud/gamma en ligne ; procédure testée par ping (DERP/direct).

## FLEET-02 — Moteurs IA distants depuis le Desktop Cloud (2026-12-03)

### LOT 1 — Cartographie IA
- Beta (Ollama local 11434) : 4 modèles réels — qwen2.5:3b, gemma2:9b, deepseek-r1:14b, qwen2.5-coder:14b.
- Alpha : joignable uniquement via Serve tailnet `https://mother-alpha.tail872a97.ts.net` (401 sans
  credential) ; Ollama 11434 loopback, bloqué depuis le réseau (conforme). Liste des modèles Alpha :
  action opérateur (credential de service).
- Parcours requête : navigateur Cloud → Traefik → gateway cloud :8443 → (pont @chat) → Serve Alpha 443
  → Caddy Alpha → gateway 3240 → core → Ollama local Alpha. Blocage auth : credential interservices.

### LOT 2 — Auth interservices (implémenté, secret non détenu par l'agent)
- Pont ajouté dans `components/mother-cloud/gateway/Caddyfile` : `handle @chat` (/api/chat,
  /api/chat/models) → `reverse_proxy https://mother-alpha.tail872a97.ts.net:443` avec
  `header_up Authorization "Basic {$MOTHER_ALPHA_BASIC}"` — credential de service dédié, révocable,
  runtime uniquement, jamais versionné ni affiché. L'utilisateur s'authentifie toujours au gateway.
- Aucune ACL modifiée, mTLS préservé, Ollama jamais exposé.

### LOT 3 — Tests réels (recette Caddy locale)
- Caddyfile validée (`caddy validate` OK) ; tests non-régression **7/7** (label Traefik, pont chat
  cible Serve uniquement, aucun credential en clair, basic_auth + SSE sur le pont).
- Pont vers Alpha avec credential factice → **401 en 2,8 s** = chaîne proxy/TLS/SNI OK, auth upstream
  appliquée. Avec le vrai `MOTHER_ALPHA_BASIC` (opérateur) → 200 + SSE, le 503 disparaît.
- Sans auth cloud → 401 ; `/healthz` → 200 sans auth.
- Résolution MagicDNS dans les conteneurs web-01 vérifiée (alpha → 100.67.97.17).

### LOT 4 — Basculement
- Cible indisponible (gamma sans Serve) → **502 explicite en 4,2 s** ; modèle inconnu → erreur explicite.

### Activation (opérateur, app Coolify ID 8)
1. Créer un credential de service basic-auth dédié sur Alpha (révoquable, distinct du compte opérateur).
2. Le définir en variable runtime `MOTHER_ALPHA_BASIC` (base64 user:pass) sur l'app ID 8 — jamais en buildtime.
3. Redéployer depuis `integration/nostromo-v2-unified` (pont présent dans la source).
4. Vérifier depuis le domaine : `/api/chat/models` → 200 (liste Alpha), chat SSE réel, métriques.
Rollback : retirer la route @chat / redeployer le SHA précédent.
