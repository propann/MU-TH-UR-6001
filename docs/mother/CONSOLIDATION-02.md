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
