# components/mother-cloud — stack officielle unique Mother Cloud (convergence session 6, base RC2)

Plan préparé, **non appliqué sur IONOS** : voir `docs/mother-cloud/COOLIFY-DEPLOYMENT.md`.
Branche de déploiement cible : `integration/mother-cloud-rc2`.

## Contenu

- `docker-compose.yml` — **stack officielle unique** : `mother-cloud` (Core + Desktop + Sonic),
  `mother-relay` (WireGuard sortant), `restic-backup` (profil `backup`).
- `Dockerfile` — image autonome multi-stage (node:22-bookworm-slim, build dans Docker,
  embarque uniquement les artefacts compilés, `USER node`, `EXPOSE 3000`).
- `coolify-app.yml` — fiche de configuration de l'app Coolify (projet indépendant `mother-cloud`).
- `.env.example` — **noms** de variables uniquement, jamais de valeurs.
- ~~`gateway/`~~ supprimé : le proxy Coolify (Traefik, TLS) fait la façade publique ;
  le core filtre les `Host` via `MOTHER_ALLOWED_HOSTS` (anti DNS-rebinding) et n'est
  publié que sur `127.0.0.1` côté hôte.

## Règles

- Ne pas modifier les apps Coolify existantes (seve-gateway, n8n x2, postgres, redis).
- Ne pas toucher au pare-feu VPS sans validation opérateur (UDP 51820 commenté par défaut).
- Aucun secret en clair ni dans Git : secrets Coolify uniquement.
- Test local obligatoire avec données synthétiques avant tout déploiement.

## Qualification locale effectuée (2026-12-01, données synthétiques)

- Build `mother-cloud:local` OK ; `compose up` : app + relay healthy.
- `/healthz` 200 ; mauvais `Host` → **421**, bon `Host` → 200 ; port publié **127.0.0.1 uniquement**
  (refusé sur l'interface LAN).
- Coffre synthétique monté read-only (`AZOTH_VAULT_PATH=/vault`) : scan → 3 fichiers,
  graphe wikilinks/backlinks OK, recherche plein texte OK.
- `mother-relay` : `wg0` up (port 51820 interne, rien de publié).
- `restic-backup` (profil `backup`) : init + backup + forget/prune + check → « no errors were found ».
