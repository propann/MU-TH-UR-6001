# MOTHER CLOUD — architecture convergée (session 6, base RC2)

Date : 2026-12-01. Branche `integration/mother-cloud-rc2`.
Stack officielle unique : `components/mother-cloud/docker-compose.yml`
(testée localement, données synthétiques — voir README du composant).

```
 Internet ──HTTPS──▶ proxy Coolify (Traefik, TLS, mother.azoth.cloud)
                          │  réseau externe "coolify"
                          ▼
              ┌───────── mother-cloud ─────────┐  ports publiés 127.0.0.1 UNIQUEMENT
              │  Core + Desktop + Sonic        │  Host filtré (MOTHER_ALLOWED_HOSTS → 421)
              │  0.0.0.0 dans le conteneur     │  (MOTHER_ALLOW_NON_LOOPBACK=1, opt-in)
              └───────────┬────────────────────┘
                          │ réseau interne "mother-private" (internal: true)
              ┌───────────┴────────────┬──────────────────┐
              ▼                        ▼                  ▼
        volume mother-vault    mother-relay        restic-backup (profil "backup")
        (Mother Storage,        WireGuard serveur   sauvegardes chiffrées
         autorité d'écriture     wg0, UDP 51820     du coffre, rétention
         du coffre doc)          NON publié tant    7j/4sem/6mois
                                 que pare-feu
                                 non validé
                          ▲
              connexion SORTANTE des machines domestiques (box NAT, aucun port entrant)
```

## Briques

1. **mother-cloud** (app) — Mother Core + Desktop + Sonic, image multi-stage
   `components/mother-cloud/Dockerfile` (node:22-bookworm-slim, `USER node`,
   `SUPERIA_HOME=/data`, `AZOTH_VAULT_PATH=/vault`). Façade proxy Coolify ; pas de
   second gateway Caddy (brique supprimée à la convergence).
2. **mother-relay** — WireGuard serveur (linuxserver/wireguard), peers
   thinkpad/node-001/node-002, clés dans le volume `wg-config` (0600). Réutilise
   Mother Link (mTLS) pour le trafic applicatif ; le cloud ne fait pas relais de modèles.
3. **restic-backup** (profil `backup`) — sauvegardes chiffrées du volume `mother-vault`.

## Ce qui a convergé (session 6)

- Une seule stack Compose officielle (la stack concurrente `deploy/coolify/` + gateway
  Caddy ont été retirés).
- Le support `MOTHER_ALLOW_NON_LOOPBACK` / `MOTHER_ALLOWED_HOSTS` du core (étude
  private-cloud) a été restauré après la fusion — il est requis par la stack officielle.
- Tests locaux : 364/364 tests unitaires core OK ; build image OK ; healthz/421/200 ;
  scan/graphe/recherche sur coffre synthétique ; wg0 up ; restic check OK.

## Hors périmètre (volontairement)

- MinIO/PostgreSQL : non retenus pour l'instant (Markdown + petites PJ servis par l'API
  documentaire du core) ; MinIO documenté comme option si la volumétrie explose.
- Aucun port interne (Ollama, Quant, SQLite, Mother Link) exposé sur Internet.
- Pas de déploiement réel : arrêt avant modifications des services IONOS.
