# components/mother-cloud — paquet Coolify Mother Cloud (FIX-CLOUD-01)

Branche : `feat/mother-cloud-coolify`. Plan qualifié localement (simulation Coolify,
données synthétiques) — voir `docs/mother-cloud/rapports/FIX-CLOUD-01.md`.

## Config Coolify exacte

- Type : **Docker Compose**, source `github.com/propann/MU-TH-UR-6001`, branche `feat/mother-cloud-coolify`
- **Base Directory** : `/components/mother-cloud`
- **Docker Compose Location** : `/docker-compose.yml`
- Domaine : `mu-th-ur-6001.duckdns.org` (A → 87.106.53.52), TLS Let's Encrypt via Traefik

## Architecture

```
Internet ──HTTPS──▶ Traefik/Coolify ──▶ mother-gateway (Caddy :8443, basic auth, bind 127.0.0.1:8443)
                                          │ réseau mother-private (internal)
                                          ▼
                              mother-core :3230 (0.0.0.0 conteneur, AUCUN port hôte, allowlist Host)
                              mother-storage (volume mother-vault, ro)
                              [profil vpn]  mother-relay (WireGuard)
                              [profil backup] restic-backup
```

Corrections vs f73274c : plus de `network_mode: service:mother-gateway` (cause du
`PID from pipe: EOF` de runc), Caddyfile embarqué dans l'image gateway, plus de
`${VAR:?...}` sur les secrets (build-time.env sans secrets suffit), WG/backup en profils.

## Fichiers

- `docker-compose.yml` — stack officielle
- `Dockerfile` — image core (multi-stage, node:22-bookworm-slim, USER node)
- `gateway/` — image gateway reproductible (Dockerfile + Caddyfile + entrypoint.sh)
- `coolify-app.yml` — fiche Coolify + matrice des variables (buildtime/runtime/secret)
- `.env.example` — noms de variables uniquement

## Règles

- Secrets runtime uniquement (`MOTHER_GATEWAY_BASIC_HASH`, `RESTIC_PASSWORD`), jamais
  en build-time, jamais en clair. Échapper `$$` si transit par fichier .env.
- Aucun port UDP publié (pare-feu IONOS inchangé). Ne pas toucher aux autres apps Coolify.
- `docker compose down` sans `-v` uniquement (jamais de suppression de volumes).
- Coffre documentaire en lecture seule pendant la recette Cloud.
