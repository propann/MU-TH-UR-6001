# Architecture réseau — connexion au monde (V06B Phase E / LOT 4)

## Séparation des plans

```
        Internet
            │  (HTTPS 443 uniquement, via gateway)
            ▼
      ┌─ Gateway (profil gateway) ── TLS, auth forte, rate limit
      │        sépare : UI web / API métier / admin / transports internes
      ▼
   Réseau privé Mother (WireGuard ou Tailscale)
      ├── Workstation (Desktop, 127.0.0.1:3210)
      ├── Compute nodes (Ollama 11434, jobs)
      ├── Server local
      └── Edge (Raspberry)
            │  aucun port interne exposé directement
            ▼
        VPS IONOS = uniquement le relais/gateway, jamais les services internes
```

- **Accès utilisateur distant** : via gateway HTTPS uniquement. **Accès sortant Internet** : lecture seule (webFetch SSRF). **Transports internes** : mTLS Mother Link. Aucune exposition directe de 3210/8765/11434.

## WireGuard vs Tailscale

| Critère | WireGuard | Tailscale |
|---|---|---|
| Simplicité | config manuelle (clés, peers, endpoints) | compte + client, quasi zéro config |
| Dépendances externes | aucune (autonome) | coordination Tailscale (derper) + compte |
| NAT / trous | peer-to-peer, STUN, relais DERP optionnel | DERP intégré, traverse tous les NAT |
| Sécurité | clés statiques, mTLS applicatif possible | WireGuard + ACL Tailscale, mais identité déléguée à un tiers |
| Autonomie / VPS IONOS | hébergeable nous-mêmes (hub sur le VPS) | dépendance au control plane de Tailscale |

**Recommandation** : **WireGuard autonome** (hub sur le VPS IONOS, peers = machines Mother), complété par l'appairage mTLS Mother Connect au niveau applicatif. Tailscale reste une option de secours si le NAT domestique bloque (DERP), mais introduit une dépendance externe au control plane — à éviter pour l'autonomie. Décision finale à valider en LOT 4 avec test réel sur le VPS (aucun déploiement effectué ici).

## Garde-fous

Inférence 100 % locale, données personnelles jamais sorties du réseau privé Mother, Quant read-only, aucun port interne exposé, aucune ouverture Internet dans cette mission.
