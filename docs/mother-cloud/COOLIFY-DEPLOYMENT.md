# COOLIFY-DEPLOYMENT — procédure de déploiement Mother Cloud (session 6, base RC2)

Date : 2026-12-01. Branche `integration/mother-cloud-rc2`.
**PLAN PRÉSENTÉ, NON APPLIQUÉ.** Aucun service IONOS modifié à ce jour
(arrêt avant modifications — décision opérateur).

## Cible

- Projet Coolify **indépendant** `mother-cloud` (ne pas toucher au projet SEVE/azoth.cloud :
  seve-gateway, n8n x2, postgres, redis inchangés).
- Ressource : type **Docker Compose**, source `github.com/propann/MU-TH-UR-6001`,
  branche `integration/mother-cloud-rc2`, fichier `components/mother-cloud/docker-compose.yml`.
- Domaine cible : `mother.azoth.cloud` (DNS A → 87.106.53.52, **création DNS après validation**).
- Réseau externe `coolify` requis (réseau du proxy Traefik) — existe déjà sur le VPS.

## Prérequis avant déploiement

1. Accès IONOS restaurés (clé SSH `~/.ssh/id_ionos_mother` autorisée par l'opérateur,
   ou jeton API Coolify read-only) — audit LOT 2 en lecture seule (voir IONOS-AUDIT.md).
2. Secrets posés dans Coolify (jamais en clair) : `RESTIC_PASSWORD`, `WG_SERVERURL`,
   `MOTHER_ALLOWED_HOSTS=mother.azoth.cloud`.
3. Tests locaux reproductibles (faits, voir components/mother-cloud/README.md) :
   build image, healthz, 421 mauvais Host, montage coffre synthétique RO, scan/graph/
   recherche, wg0 up, restic backup/check.

## Premier accès : privé uniquement

- **Tunnel SSH** : `ssh -i ~/.ssh/id_ionos_mother -L 3000:127.0.0.1:3000 <user>@87.106.53.52`
  puis `curl -H "Host: mother.azoth.cloud" http://127.0.0.1:3000/healthz`.
- Ou **WireGuard** (`wg.azoth.cloud`) une fois le port UDP 51820 décommenté **avec validation pare-feu**.
- Ne pas ouvrir le domaine publiquement avant la Phase 2 d'authentification
  (identités individuelles + sessions — voir GATEWAY-SECURITY.md).

## Données

- **Uniquement des documents synthétiques** pour la recette (jamais le vrai coffre Drive).
- Volume `mother-vault` vide au départ ; le vrai coffre n'y est copié qu'en Phase 2 de
  GOOGLE-DRIVE-EXIT-PLAN.md, après validation.

## Procédure (quand validée)

1. Créer le projet `mother-cloud` dans Coolify.
2. Créer la ressource Docker Compose (source/branche/compose ci-dessus), renseigner env + secrets.
3. Laisser le domaine vide au premier déploiement (accès par tunnel SSH uniquement).
4. Vérifier : conteneur healthy (healthcheck `/healthz`), logs sans secret, `wg0` up côté relay,
   restic init OK (profil `backup`, à la demande).
5. Ajouter le domaine `mother.azoth.cloud` après validation DNS + test HTTPS via proxy.
6. Test SSE/WebSocket du chat à travers Traefik (voir GATEWAY-SECURITY.md).

## Rollback

- Redeploy de la révision Coolify précédente (branche/commit antérieur), ou
- `restic restore latest --target /vault` (voir BACKUP-RESTORE.md) + rescan du coffre.
- Jamais de `docker system prune` global ni de redémarrage global de Docker/Coolify.

## Interdictions

- Ne pas modifier les applications Coolify existantes ni le pare-feu VPS sans validation.
- Ne pas publier de secrets, clés privées, chemins personnels, caches ou documents Drive.
- Ne pas migrer le vrai coffre Google Drive à ce stade.
- Aucun port interne (11434, 8765/8766/8767, SQLite) exposé sur Internet.
