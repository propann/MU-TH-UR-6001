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

## Cartographie réelle Tailscale (corrigée 2026-12-03, DELIVERY SPRINT 01)

Noms Tailscale vs rôles mission (ne pas confondre — source du blocage Taildrop) :

| Rôle mission | Hôte physique | Nom Tailscale | IP Tailscale | LAN |
|---|---|---|---|---|
| « Alpha » (station Xeon, cette machine) | PC fixe Pop!_OS | **mother-alpha** | 100.67.97.17 | 192.168.2.132 |
| « Beta » (ThinkPad) | ThinkPad | **mother-beta** | 100.72.170.51 | — |
| Gamma | PC Windows RTX 4060 Ti | mother-gamma | 100.70.76.71 | — |
| Cloud | IONOS | mother-cloud | 100.95.193.27 | 87.106.53.52 |

Conséquence : un Taildrop envoyé à « mother-beta » arrive sur le **ThinkPad**, pas sur le PC fixe. Les transferts Gamma destinés au PC fixe doivent cibler `mother-alpha` (100.67.97.17).

## États (jamais confondus)

détectée / joignable / enrôlée / authentifiée / autorisée / disponible / hors ligne / révoquée.
Mesures actuelles : Cloud joignable+TLS OK ; PC fixe 8765/8766 joignables (8767 peer-only) ;
ThinkPad localOnly 3230 ; node-002 .128 injoignable depuis ThinkPad à ce jour.

## Règles

Connexions sortantes privilégiées ; WireGuard optionnel (profil `vpn`, aucun port UDP ouvert) ;
jamais d'exposition publique d'Ollama, Docker API, moteurs internes ; validation TLS jamais désactivée ;
Host/Origin vérifiés (421/503 côté cloud, testé) ; SSRF/Tool Guard conservés.

## Décision ports Mother Link vs Quant (2026-12-03, DELIVERY SPRINT 02 — entérinée)

- **8766 = Quant/Freqtrade** (loopback `127.0.0.1:8766`, dépendance code : `quant_service.go` proxie vers `127.0.0.1:8766`). L'exposition LAN `192.168.2.132:8766` a été retirée (PR #27, 2026-12-03).
- **8767 = Mother Link** (mTLS, `192.168.2.132:8767`, CN=node-001, certificat client requis). Vérifié 2026-12-03 : `GET /v1/gpu` avec identité client → GPU réel remonté (RTX 3060 Ti).
- Le pont temporaire 8899 reste fermé. Ollama reste en loopback 127.0.0.1:11434. Aucune IA sur IONOS.
