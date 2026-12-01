# COOLIFY-DEPLOYMENT — Déployer Mother Cloud sur le VPS IONOS (RC3)

Date : 2026-12-01. **Aucun déploiement IONOS effectué** — procédure préparée et testée en local uniquement.

## 1. Cible

- Instance Coolify auto-hébergée connue (procédure identique à `components/Az-N8N/docs/COOLIFY.md`).
- VPS IONOS ajouté dans Coolify (**Servers**) avec une **clé SSH dédiée** (jamais la clé personnelle).
- Pare-feu IONOS : `22/tcp` (SSH), `80/tcp`, `443/tcp` (proxy Coolify), `51820/udp` (WireGuard, LOT CLOUD-03). Tout le reste drop.

## 2. Ressource Coolify

1. Projet > environnement > **New Resource** > **Private Repository (Deploy Key)**
   (le dépôt `propann/MU-TH-UR-6001` est privé — ne PAS utiliser Public Repository,
   ne jamais coller de token PAT dans Compose).
2. Branche : `integration/mother-os-v2-rc2` (ou tag `v2.0.0-rc.2`).
3. Build Pack : **Docker Compose**, base `/`, fichier `/deploy/coolify/docker-compose.yml`.
4. Variables d'environnement (depuis `deploy/coolify/.env.example`) :
   - `MOTHER_ALLOWED_HOSTS=cloud.<domaine>` — **requis**, domaine public exact (allowlist Host).
   - `MOTHER_BIND=127.0.0.1`, `MOTHER_CLOUD_PORT=3000`, limites `MOTHER_CLOUD_CPU/MEMORY`.
5. Domaine : DNS `cloud.<domaine>` → IP du VPS ; proxy Coolify en TLS automatique vers `mother-cloud:3000`.
6. **Déployer uniquement après validation opérateur.**

## 3. Ce que la stack déploie

- Image `mother-cloud:local` buildée depuis le dépôt (voir `components/mother-cloud/Dockerfile`) :
  artefacts compilés Core + Desktop + Sonic uniquement, user `node`, healthcheck `/healthz`.
- Un seul service `mother-cloud`, port publié **127.0.0.1 hôte uniquement** (le proxy Coolify fait le TLS public).
- Volume nommé `mother_cloud_data` (`/data` = SUPERIA_HOME) : identité, coffres, index, veille — **conservé entre déploiements**.
- `MOTHER_ALLOW_NON_LOOPBACK=1` positionné dans le conteneur (seul endroit autorisé pour une écoute non-loopback).
- Logs json-file bornés (10m x3), `restart: unless-stopped`, limites de ressources.

## 4. Sécurité déployée

| Mesure | Détail |
|---|---|
| Allowlist Host | `MOTHER_ALLOWED_HOSTS` exact, sans wildcard ; tout autre Host → 421 (testé) |
| Boucle locale par défaut | hors conteneur, le serveur refuse toujours non-loopback (test unitaire) |
| Ports | aucun service interne publié (Ollama/Quant/admin/SQLite non exposés) |
| mTLS | Mother Connect V06B au-dessus du transport (inchangé) |
| Secrets | uniquement via variables d'environnement Coolify ; `.env.example` sans valeurs ; `.dockerignore` exclut clés/tokens |
| TLS | proxy Coolify (Let's Encrypt via DNS du domaine) |

## 5. Qualification locale exécutée (LOT CLOUD-06, 2026-12-01)

Stack lancée en local (port 3280, volume synthétique) : build OK, healthcheck `healthy`, `/healthz` OK, `/desktop` + `/sonic` → 200 avec le domaine déclaré, `Host` inconnu → 421, bind `127.0.0.1` seul, persistance après `down`/`up` (volume conservé), nettoyage `down --volumes` OK. Commandes exactes : `deploy/coolify/README.md`.

## 6. Mise à jour / rollback

- Mise à jour : changer branche/tag dans Coolify → redeploy ; le volume `mother_cloud_data` préserve identité et données.
- Rollback Coolify : redeploy de l'image précédente (historique conservé par Coolify).
- Rollback manuel : `docker compose -f deploy/coolify/docker-compose.yml up -d --no-build` (image précédente) ; restauration du volume via restic (`BACKUP-AND-RESTORE.md`).
- Désinstallation : supprimer la ressource Coolify + `docker volume rm mother_cloud_data` **uniquement après** sauvegarde restic vérifiée.

## 7. Limites

- Non testé : TLS public réel, DNS, déploiement Coolify réel sur IONOS (attente validation opérateur).
- Le VPN WireGuard n'est pas géré par cette stack (voir `WIREGUARD-NETWORK.md`).
