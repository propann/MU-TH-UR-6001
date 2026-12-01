# NETWORK — architecture réseau Mother Cloud

Date : 2026-12-01. Branche `feat/mother-cloud-coolify`.

## Topologie cible

```
                        Internet
                           │  (HTTPS 443 via proxy Coolify/Traefik, TLS auto)
                           ▼
   ┌─────────────┐    ┌───────────────┐    ┌────────────────────────────┐
   │  smartphone │    │  mother-gateway │    │  réseau docker mother-private (internal) │
   │  ThinkPad   │──wg─│  (Caddy, 8443) │───▶│  mother-core :3230  wireguard  restic     │
   └─────────────┘    └───────────────┘    └────────────────────────────┘
        ▲                  ▲                        ▲
        │ WireGuard UDP 51820 (optionnel,      │ mTLS Mother Link (LAN 8767/8766)
        │  UNIQUEMENT après validation firewall)│ nœuds node-001 (.132) / node-002 (.128)
        └──────────────────┘
```

## Principes

- **deny-by-default** : seuls le gateway (via proxy) et éventuellement WireGuard sont exposés ; tout le reste est sur `mother-private` (internal).
- **HTTPS** : TLS terminé par le proxy Coolify (domaine `mother.azoth.cloud`) ; Caddy interne en clair sur 8443 loopback. HSTS + CSP posés (voir `deploy/mother-cloud/gateway/Caddyfile`).
- **Authentification** : session cookie HttpOnly SameSite émise par mother-core ; 401 sans session ; jamais de secret dans l'URL.
- **WireGuard** : serveur sur le VPS (linuxserver/wireguard), peers = thinkpad, node-001, node-002. **Port UDP 51820 non publié tant que le pare-feu VPS n'est pas validé** (commenté dans le compose). Accès smartphone = client WireGuard + navigateur sur `https://mother.azoth.cloud`.
- **Mother Link** : mTLS interne au LAN (8767/8766) inchangé ; le cloud ne sert pas de relais de modèles, seulement de gateway d'accès et de stockage.
- **Pas d'exposition d'Ollama** : 11434 reste loopback sur chaque machine.

## Ports

| Port | Cible | État |
|---|---|---|
| 443/80 | proxy Coolify (Traefik) | existants |
| 8000 | UI/API Coolify | existant (loopback recommandé côté firewall) |
| 8443 | gateway interne | 127.0.0.1 uniquement |
| 51820/udp | WireGuard | **commenté — en attente de validation firewall** |
| 8767 / 8766 | mTLS Mother Link (LAN) | existants, inchangés |
