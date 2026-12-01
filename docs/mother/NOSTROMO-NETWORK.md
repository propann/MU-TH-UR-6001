# NOSTROMO-NETWORK — réseau Nostromo/Mother (NOSTROMO-02, 2026-12-01, mesures réelles)

Voir aussi `../migration/mother-os-v2/NETWORK-INVENTORY.md` (mesures 2026-12-01 17:11 UTC).

## Topologie

```
                 Internet
                    │ HTTPS (Let's Encrypt via Traefik/Coolify)
              ┌─────┴─────┐
              │ Mother Cloud (IONOS 87.106.53.52)          │  mu-th-ur-6001.duckdns.org
              │  gateway Caddy (basic auth recette) :8443   │  /healthz public, reste 401
              │  core :3230 (jamais publié)                  │  ports VPS ouverts: 22/80/443/8000
              └─────┬─────┘
        connexions SORTANTES authentifiées (HTTPS/mTLS), aucun port entrant côté box
    ┌─────────────┼──────────────┐
    ▼             ▼              ▼
 ThinkPad      PC fixe        Windows (Ryzen/RTX)
 (node-002)    (node-001)     (à enrôler — kit install/windows, NOSTROMO-INFRA-01)
    └───────────┴──────────┘
         LAN 192.168.2.0/24 · mTLS 8767/8766 peer-only
```

## États (jamais confondus)

détectée / joignable / enrôlée / authentifiée / autorisée / disponible / hors ligne / révoquée.
Mesures actuelles : Cloud joignable+TLS OK ; PC fixe 8765/8766 joignables (8767 peer-only) ;
ThinkPad localOnly 3230 ; node-002 .128 injoignable depuis ThinkPad à ce jour.

## Règles

Connexions sortantes privilégiées ; WireGuard optionnel (profil `vpn`, aucun port UDP ouvert) ;
jamais d'exposition publique d'Ollama, Docker API, moteurs internes ; validation TLS jamais désactivée ;
Host/Origin vérifiés (421/503 côté cloud, testé) ; SSRF/Tool Guard conservés.
