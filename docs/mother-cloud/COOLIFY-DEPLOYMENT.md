# COOLIFY — déploiement Mother Cloud (PLAN PRÉSENTÉ, NON APPLIQUÉ)

Date : 2026-12-01. Branche : `feat/mother-cloud-coolify`. Paquet : `deploy/mother-cloud/`.

## État actuel et prérequis

- Coolify core UP (`87.106.53.52:8000`), apps existantes 503, **pas de SSH ni de jeton API depuis le ThinkPad** → le déploiement se fera **depuis l'UI Coolify par l'opérateur**, ou après fourniture des accès.
- Prérequis bloquants : DNS `mother.azoth.cloud` → 87.106.53.52 ; secrets posés dans Coolify ; apps existantes intactes.

## Plan d'application (ordre)

1. **Projet Coolify** existant `azoth.cloud` → nouvelle application **« mother-cloud »**, type *Docker Compose*, source `github.com/propann/MU-TH-UR-6001`, branche `feat/mother-cloud-coolify`, fichier `deploy/mother-cloud/docker-compose.yml`.
2. **Domaine** : `mother.azoth.cloud` (A → 87.106.53.52) ; TLS automatique via le proxy Coolify. Le gateway interne écoute en 127.0.0.1:8443.
3. **Secrets** (jamais en clair) : `MOTHER_GATEWAY_DOMAIN`, `WG_SERVERURL`, `restic_password` (fichier `/run/secrets/restic_password`).
4. **Réseau** : `mother-private` interne ; seul `mother-gateway` rejoint le réseau `coolify` (existant). Aucun port publié sauf 127.0.0.1:8443. **Le port UDP 51820 (WireGuard) reste commenté** → aucune modification du pare-feu VPS sans validation.
5. **Déploiement** : build du Dockerfile (multi-stage Node 22 : tsc + Vite) → `docker compose up -d` géré par Coolify → healthchecks `/healthz` (gateway) et core.
6. **Vérifications post-déploiement** : `https://mother.azoth.cloud/healthz` → 200 ; UI login 401 sans session ; `docker ps` montre mother-core healthy ; volumes `mother-data`, `mother-backups`, `wg-config` présents.

## Sauvegarde

- Tâche planifiée Coolify (toutes les 5 min possible, recommandé : horaire) lançant le service `restic-backup` (profil `backup`) : snapshot chiffré du volume `mother-data` vers `mother-backups`, rétention 7 jours / 4 semaines.
- Snapshots VPS IONOS en complément (hors Coolify).

## Rollback

1. Coolify : redeploy de la branche/tag précédent (ex. `v2.0.0-rc.1`) — aucune perte de données (volumes persistants).
2. Ou `restic restore` du dernier snapshot vers `mother-data`.
3. Retirer le domaine `mother.azoth.cloud` si besoin. **Jamais de suppression des volumes.**

## Ce qui n'est PAS fait

Aucune application Coolify modifiée, aucun pare-feu VPS modifié, aucun déploiement exécuté, aucun secret manipulé hors fichiers locaux 0600.
