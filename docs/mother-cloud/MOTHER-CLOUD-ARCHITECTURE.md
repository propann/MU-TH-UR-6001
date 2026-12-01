# MOTHER CLOUD — architecture (FIX-CLOUD-01, 3 briques + 2 optionnelles)

Date : 2026-12-01. Branche `feat/mother-cloud-coolify`. Paquet : `components/mother-cloud/`
(qualifié localement en simulation Coolify, données synthétiques — voir
`docs/mother-cloud/rapports/FIX-CLOUD-01.md`).

```
 Internet ──HTTPS──▶ proxy Coolify (Traefik, mu-th-ur-6001.duckdns.org, Let's Encrypt)
                          │ réseau externe "coolify"
                          ▼
              mother-gateway (Caddy :8443, basic auth bcrypt, bind hôte 127.0.0.1:8443)
                          │ réseau mother-private (internal) — Host forcé à mother-core:3230
                          ▼
              ┌────────────── mother-private (internal) ──────────────┐
              │  mother-core :3230 (0.0.0.0 conteneur, MOTHER_ALLOW_  │
              │  NON_LOOPBACK=1, AUCUN port hôte, allowlist Host)     │
              │  mother-storage (volume mother-vault, ro)             │
              │  [profil vpn]    mother-relay (WireGuard, wg0)        │
              │  [profil backup] restic-backup                        │
              └───────────────────────────────────────────────────────┘
                          ▲ (profil vpn) WireGuard, UDP 51820 NON publié sans validation
        machines domestiques (connexion SORTANTE depuis la box)
```

## Changements vs f73274c (déploiement en échec)

- **Plus de `network_mode: service:mother-gateway`** → cause du `runc: can't get final
  child's PID from pipe: EOF` au recréation du gateway. Le core a son propre netns sur
  `mother-private` et n'est jamais publié côté hôte.
- **Caddyfile embarqué dans l'image gateway** (`gateway/Dockerfile`) → plus de dépendance
  au répertoire temporaire Coolify.
- **Plus de `${VAR:?...}`** → compose interprétable avec un build-time.env sans secrets.
- **WireGuard / restic en profils** (`vpn`, `backup`) → hors chemin critique.

## Briques

1. **mother-gateway** — image reproductible (Caddy + Caddyfile + entrypoint.sh). Basic auth
   bcrypt injectée au runtime (sed ; `$$` d'un .env corrompraient le hash, d'où l'injection
   par variable d'env directe). Refus de démarrer sans hash valide. `/healthz` public ;
   tout le reste 401. SSE `flush_interval -1`. Port interne 8443. TODO Phase 2 : sessions
   cookie signées + identités individuelles.
2. **mother-core** — image multi-stage node:22-bookworm-slim (`USER node`), écoute 0.0.0.0
   conteneur (opt-in), allowlist `MOTHER_ALLOWED_HOSTS`. Volumes : `mother-vault` (ro),
   `mother-state`. Aucun port publié.
3. **mother-storage** — supervision/idempotence du volume `mother-vault` (SSD VPS, ro en
   recette). Versions/restauration : restic chiffré (profil `backup`). MinIO/PostgreSQL
   volontairement non retenus pour l'instant.
4. **[vpn]** mother-relay — WireGuard serveur, peers thinkpad/node-001/node-002, connexion
   sortante des domestiques, UDP 51820 non publié sans validation pare-feu.
5. **[backup]** restic-backup — `RESTIC_PASSWORD` requis (refus propre sinon), rétention
   7j/4sem/6mois, `check` partiel.

## Qualification locale (résumé — détails dans le rapport FIX-CLOUD-01)

Build avec build-time.env sans secrets OK ; healthz 200 ; 401 sans auth / 200 avec ;
Host forgé rejeté ; core non publié et refusé depuis le LAN ; restart gateway/core
indépendants (plus d'EOF) ; persistance volume après down+redeploy depuis clone frais ;
profils vpn (wg0 up) et backup (refus propre sans secret, check OK avec) ; 356/356 tests core.
