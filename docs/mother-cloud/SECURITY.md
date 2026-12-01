# SECURITY — Mother Cloud (FIX-CLOUD-01)

Date : 2026-12-01. Branche `feat/mother-cloud-coolify`.
Documents détaillés : `THREAT-MODEL.md` (menaces), `rapports/FIX-CLOUD-01.md` (diagnostic),
`components/mother-cloud/gateway/entrypoint.sh` (injection du secret).

## Règles absolues

- **Aucun secret dans Git, les images Docker, les logs ou les rapports** : `MOTHER_GATEWAY_BASIC_HASH`
  et `RESTIC_PASSWORD` sont des secrets **runtime uniquement** (jamais "Available at Buildtime"
  dans Coolify, jamais en build arg). Hash bcrypt généré avec `caddy hash-password`.
- Si un secret transite par un fichier `.env`, échapper les `$` en `$$` (compose interpole les .env).
- Clés WireGuard dans le volume `wg-config` (0600), jamais versionnées.
- Clé SSH IONOS dédiée : `~/.ssh/id_ionos_mother` (privée jamais copiée ; publique installée par l'opérateur).

## Surface d'exposition

- Seul le **proxy Coolify/Traefik** (443) est public. Le gateway Caddy n'est publié que sur
  `127.0.0.1:8443` (tunnel SSH). Le **core n'a aucun port publié** et ne rejoint que le réseau
  interne `mother-private` (vérifié localement : `docker port` vide, refus depuis le LAN).
- WireGuard (profil `vpn`) : aucun port UDP publié sans validation pare-feu opérateur.
- Aucun port interne (Ollama 11434, Quant, SQLite, Mother Link) exposé sur Internet.

## Authentification et en-têtes

- Gateway : basic auth bcrypt sur toutes les routes sauf `/healthz` ; refus de démarrer sans
  hash valide. **Basic auth = protection de recette** ; Phase 2 : sessions cookie signées +
  identités individuelles côté core (ne pas exposer publiquement avant).
- Le gateway force `Host: mother-core:3230` vers le core ; le core applique sa propre
  allowlist `MOTHER_ALLOWED_HOSTS` (421 sinon, testé). Aucun en-tête client de confiance implicite.
- En-têtes de sécurité (HSTS, nosniff, Referrer-Policy, CSP) posés par le gateway.
- SSE (chat) : `flush_interval -1` ; à revalider à travers Traefik en recette distante.

## Variables Coolify (matrice exacte dans components/mother-cloud/coolify-app.yml)

Publics build+runtime : `MOTHER_ALLOWED_HOSTS`, `MOTHER_RAG_LEXICAL_ONLY`, `WG_SERVERURL`,
`WG_SERVERPORT`, `WG_PEERS`. Secrets runtime : `MOTHER_GATEWAY_BASIC_HASH`, `RESTIC_PASSWORD`.
Le compose s'interpole et se construit **sans aucun secret** (vérifié avec 0 variable).

## Données

- Coffre documentaire **read-only** pendant la recette Cloud ; Google Drive intact, jamais modifié.
- Jamais de `docker compose down -v` sur les volumes de production.
- Sauvegardes : restic chiffré (profil `backup`), rétention 7j/4sem/6mois, check partiel.
- Scan des secrets du dépôt avant chaque push (git grep PRIVATE KEY / mots de passe).
