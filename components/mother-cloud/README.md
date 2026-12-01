# components/mother-cloud — paquet déployable Coolify (Mother Cloud)

Plan présenté, **non appliqué** : voir `docs/mother-cloud/COOLIFY-DEPLOYMENT.md`.

- `docker-compose.yml` — stack complète (gateway Caddy, mother-core, WireGuard, restic) sur réseau privé interne.
- `Dockerfile` — image autonome de Mother Core depuis le dépôt (Node 22, multi-stage).
- `gateway/Caddyfile` — TLS interne, 401 sans session, en-têtes de sécurité.
- `coolify-app.yml` — fiche de configuration de l'app Coolify (source GitHub, branche, domaine, secrets requis).
- `.env.example` — **noms** de variables uniquement.

Règles : ne pas modifier les apps Coolify existantes (seve-gateway, n8n x2) ; ne pas toucher au pare-feu VPS sans validation (51820/udp commenté) ; aucun secret en clair.
