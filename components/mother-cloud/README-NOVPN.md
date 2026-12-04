# NOVPN — worker/coordinateur sans VPN (NET-04)

## Binaires

- `cmd/worker` → `mother-cloud-worker` : boucle 100 % sortante (HTTPS + mTLS) vers le coordinateur.
- `cmd/coordinator` → `mother-cloud-coordinator` : sert `/v1/hello`, `/v1/tasks/next`,
  `/v1/tasks/result`, `/healthz` en mTLS obligatoire. État persistant via `MOTHER_COORD_STATE`.

## Déploiement IONOS (préparé, NON appliqué — gate opérateur)

Overlay compose (ne touche pas à la stack officielle) :

    docker compose -f docker-compose.yml -f docker-compose.novpn.yml up -d mother-coordinator

+ snippet `gateway/Caddyfile.novpn.snippet` dans le Caddyfile du gateway (route `/v1/*`
vers `mother-coordinator:8444` avec certificat client cloud). TLS externe inchangé
(Traefik/Coolify, Let's Encrypt, `mu-th-ur-6001.duckdns.org`). Aucun port hôte publié.

## Config worker (exemple ALPHA)

```json
{
  "nodeId": "alpha",
  "coordinatorUrl": "https://mu-th-ur-6001.duckdns.org",
  "cert": "/home/azoth/.config/mother-link/identity/identity.crt",
  "key": "/home/azoth/.config/mother-link/identity/identity.key",
  "ca": "/etc/mother-link/ca.crt",
  "capabilities": ["ping", "ollama.chat"]
}
```

Règles : Ollama reste en loopback (jamais exposé), tâches whitelist (`ping`, `ollama.chat`),
aucun shell/proxy, anti-rejeu nonce+fenêtre 60 s, révocation par empreinte de certificat
(indépendante de l'IP), rate limit, reconnexion backoff+jitter.

## Tests

`go test -race .` (14 tests) + `node --test tests/novpn-overlay.test.mjs` (3 tests).
Inférence réelle : `MOTHER_CLOUD_REAL_OLLAMA=1 go test -run TestLiveRealOllamaInference .`
