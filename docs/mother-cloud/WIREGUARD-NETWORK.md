# WIREGUARD — réseau sécurisé IONOS ↔ machines domestiques

Date : 2026-12-01. Branche `integration/mother-cloud-rc2` (convergence session 6).

## Modèle : connexion SORTANTE depuis la box Internet

```
 VPS IONOS (87.106.53.52)          box Internet (domicile)          PC fixe / node-002
 ┌──────────────────┐             ┌──────────────┐              ┌──────────────────┐
 │ mother-relay     │◀── wg UDP ──│  box (NAT)   │── LAN ──────▶│ 192.168.2.132/128│
 │ wg0 :51820       │   (le client │  aucun port  │              │ (services inchangés,│
 │ (serveur)        │    initie)   │  entrant     │              │  non exposés)    │
 └──────────────────┘             └──────────────┘              └──────────────────┘
        ▲                                                              ▲
        └──── ThinkPad / smartphone (clients wg, peers) ──────────────┘
```

- Le serveur WireGuard tourne sur le VPS (`mother-relay`, linuxserver/wireguard). Les machines domestiques sont **clients** : elles initient une connexion sortante vers `wg.azoth.cloud:51820` — **aucune ouverture de port sur la box**.
- Aucun service domestique exposé directement : Ollama (11434), Quant (8766), SQLite, Mother Link (8767/8766) restent sur le LAN privé, accessibles uniquement via le tunnel wg ou Mother Link mTLS.
- Règles peer-only existantes non modifiées ; pare-feu IONOS non modifié sans validation (le 51820/udp du compose reste commenté jusqu'à validation).
- Une fois le tunnel établi, le ThinkPad accède à `https://mother.azoth.cloud` (gateway authentifié) depuis n'importe quelle connexion Internet autorisée, et au LAN domestique via wg.

## Identités

- Clés wg générées dans le volume `wg-config` (0600), jamais dans Git. Peers nommés : thinkpad, node-001, node-002.
- Les identités Mother Link (mTLS, empreintes) sont réutilisées telles quelles — pas de nouveau mécanisme d'enrollment.

## Test local (2026-12-01)

`wg show wg0` dans le conteneur relay : interface up, port 51820, peers générés (clés masquées). Le port n'était pas publié en local (test).

## Complément session 6 (2026-12-01)

- Brique rebaptisée `mother-relay` dans la stack officielle ; le port UDP 51820 reste
  **commenté** (pare-feu IONOS inchangé sans validation opérateur).
- Test local reconduit sur la stack convergée : `wg0` up, port 51820 interne, peers
  générés, clés masquées, rien de publié côté hôte.
