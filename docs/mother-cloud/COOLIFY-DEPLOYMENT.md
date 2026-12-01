# COOLIFY — déploiement Mother Cloud (PLAN PRÉSENTÉ, NON APPLIQUÉ sur IONOS)

Date : 2026-12-01. Branche `feat/mother-cloud-coolify`. **Testé localement en Docker (données synthétiques) — voir MOTHER-CLOUD-ARCHITECTURE.md.**

## Configuration exacte à saisir dans Coolify

Projet existant `azoth.cloud` → **Nouvelle application** :

| Champ | Valeur |
|---|---|
| Nom | `mother-cloud` |
| Type | Docker Compose |
| Source | `github.com/propann/MU-TH-UR-6001` |
| Branche | `feat/mother-cloud-coolify` |
| Fichier compose | `components/mother-cloud/docker-compose.yml` |
| Domaine | `mother.azoth.cloud` (DNS A → 87.106.53.52) ; TLS auto par le proxy Coolify |

**Secrets / variables d'environnement** (Coolify → Settings, jamais en clair) :
- `MOTHER_GATEWAY_DOMAIN=mother.azoth.cloud`
- `MOTHER_GATEWAY_BASIC_HASH=<hash bcrypt>` (générer : `caddy hash-password --plaintext <motdepasse>`)
- `WG_SERVERURL=wg.azoth.cloud`, `WG_SERVERPORT=51820`, `WG_PEERS=thinkpad,node-001,node-002`
- `RESTIC_PASSWORD=<secret>`

**Healthcheck Coolify** : chemin `/healthz` via le domaine, intervalle 30 s.

## Ordre d'application

1. DNS `mother.azoth.cloud` → 87.106.53.52 (chez le registrar).
2. Créer l'app + secrets + domaine dans Coolify.
3. Déployer (build Dockerfile multi-stage Node 22).
4. Vérifier : `https://mother.azoth.cloud/healthz` → 200 ; sans auth → 401 ; `docker ps` → 4 services healthy.
5. Tâche planifiée horaire : lancer le service `restic-backup` (profil `backup`).

## Contraintes respectées

- Applications existantes (seve-gateway, n8n x2, postgres, redis) **non modifiées**.
- Pare-feu VPS **non modifié** : le port UDP 51820 reste commenté dans le compose ; à activer UNIQUEMENT après validation opérateur.
- Rollback : redeploy branche précédente ou restic restore (BACKUP-RESTORE.md).

## Prérequis bloquants (à demander à l'opérateur)

- Explication des **503** actuels sur azoth.cloud / n8n / pedago (apps arrêtées ?).
- Accès SSH (clé publique ThinkPad) ou jeton API Coolify read-only pour l'audit complet (IONOS-AUDIT.md).
