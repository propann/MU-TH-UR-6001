# Déployer Mother Cloud avec Coolify (RC3)

Ce guide vise l'instance Coolify auto-hébergée connue (même procédure que
`components/Az-N8N/docs/COOLIFY.md`). **Aucun déploiement IONOS n'est effectué
sans validation opérateur explicite.**

## Prérequis

- Instance Coolify auto-hébergée + serveur VPS IONOS ajouté dans **Servers**
  (clé SSH dédiée, pare-feu : 22/tcp, 80/tcp, 443/tcp, 51820/udp pour WireGuard —
  voir `WIREGUARD-NETWORK.md`).
- Dépôt GitHub `propann/MU-TH-UR-6001` accessible depuis Coolify. Dépôt **privé** :
  utiliser une ressource **Private Repository (Deploy Key)** ou un token à portée
  minimale, jamais un token PAT personnel en clair dans Compose.
- Branche cible : `integration/mother-os-v2-rc2` (ou tag `v2.0.0-rc.2`).

## Créer la ressource

1. Projet > environnement > **New Resource** > *Private Repository (with deploy key)*.
2. URL du dépôt, branche `integration/mother-os-v2-rc2`.
3. Build Pack : **Docker Compose**.
4. Base directory : `/` ; Compose file : `/deploy/coolify/docker-compose.yml`.
5. Renseigner les variables d'environnement (copier `deploy/coolify/.env.example`) :
   - `MOTHER_ALLOWED_HOSTS` = domaine public exact (ex. `cloud.mother.example`) — **requis**,
     sans ce domaine le serveur répond 421 (allowlist Host anti DNS-rebinding).
   - `MOTHER_BIND=127.0.0.1`, `MOTHER_CLOUD_PORT=3000`, limites CPU/mémoire.
6. Domaine : faire pointer le DNS du domaine choisi vers l'IP du VPS, configurer
   le proxy Coolify (TLS automatique) vers `http://mother-cloud:3000`.
7. **Ne pas déployer** avant validation opérateur.

## Ce que la stack fait / ne fait pas

- Déploie uniquement le **plan applicatif** : Mother Core + Mother Desktop + Sonic
  (route `/sonic`), derrière le proxy Coolify (TLS public), port publié en loopback hôte.
- Données persistantes dans le volume nommé `mother_cloud_data` (`/data`) :
  identité, coffres montés, index, veille — **conservées** entre redéploiements.
- **N'expose aucun** service Ollama, Quant, SQLite ou API d'administration.
- Journaux json-file bornés (10m x3), healthcheck `/healthz`, limites de ressources.

## Mise à jour et rollback

- Mise à jour : changer la branche/le tag dans Coolify → redeploy. Le volume
  `mother_cloud_data` est conservé (identité, données, index préservés).
- Rollback Coolify : redeploy de l'image/tag précédent (Coolify conserve l'historique).
- Rollback manuel : `docker compose -f deploy/coolify/docker-compose.yml up -d --no-build`
  avec l'image précédente, ou restauration du volume depuis une sauvegarde restic
  (voir `BACKUP-AND-RESTORE.md`).

## Test local (LOT CLOUD-06) — sans IONOS, données synthétiques

```bash
cp deploy/coolify/.env.example /tmp/mother-cloud-test.env
# éditer : MOTHER_ALLOWED_HOSTS=cloud.test.local, MOTHER_CLOUD_PORT=3280
docker compose -f deploy/coolify/docker-compose.yml --env-file /tmp/mother-cloud-test.env up -d --build
curl -s http://127.0.0.1:3280/healthz
curl -s -o /dev/null -w '%{http_code}\n' -H 'Host: cloud.test.local:3280' http://127.0.0.1:3280/desktop
curl -s -o /dev/null -w '%{http_code}\n' -H 'Host: evil.example:3280'  http://127.0.0.1:3280/healthz   # attendu : 421
# persistance : recréer le conteneur, vérifier /data conservé
docker compose -f deploy/coolify/docker-compose.yml down && docker compose -f deploy/coolify/docker-compose.yml --env-file /tmp/mother-cloud-test.env up -d
# arrêt : docker compose -f deploy/coolify/docker-compose.yml down   (volume conservé ; --volumes pour purger)
```
