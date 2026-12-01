# WIREGUARD-ARCHITECTURE — Réseau privé Mother (LOT 1)

Date : 2026-12-01. Étude uniquement — **aucun déploiement, aucune règle pare-feu modifiée**.

## 1. Décision : WireGuard autonome (hub IONOS)

Reprend et fige la recommandation de `NETWORK-ARCHITECTURE.md` (V06B Phase E) :

| Critère | WireGuard autonome | Tailscale |
|---|---|---|
| Autonomie | totale — nous hébergeons le hub sur notre VPS IONOS | dépend du control plane Tailscale (compte + coordination externe) |
| NAT / trous | peer-to-peer, STUN ; relais DERP **optionnel et auto-hébergeable** | DERP intégré mais tiers |
| Identités | clés WireGuard propres, + mTLS Mother Connect au niveau applicatif | identité déléguée à un tiers |
| Révocation | simple (retirer la clé publique du peer) | via console externe |
| Coût | nul (wg est dans le noyau Linux) | gratuit en dessous de seuils, mais dépendance |

**Choix : WireGuard autonome.** Tailscale reste documenté comme option de secours si un NAT symétrique bloque le pair-à-pair (test réel à faire sur le VPS avant décision finale — aucun test effectué ici).

## 2. Topologie

```
                 Internet
                    │ 443 (gateway) + 51820/udp (WireGuard hub)
                    ▼
        ┌──── VPS IONOS (hub) ────┐
        │  wg0 10.66.0.1/24       │  endpoint public, IP fixe ou DNS
        │  forward ip activé      │  PAS de service métier exposé
        └────┬────────────────────┘
             │  tunnel chiffré
   ┌─────────┼──────────┬─────────────┬──────────────┐
   ▼         ▼          ▼             ▼              ▼
 PC fixe  ThinkPad   Xeon        Windows RTX     Pi 5        Smartphone
 .10      .11        .20         .21             .30         .40
```

- Le VPS est **hub + relais uniquement** : il fait tourner `wireguard` (et plus tard le gateway 443, LOT 6). Aucune base de données, aucun coffre, aucune API métier dessus.
- Chaque machine a une **paire de clés individuelle** ; la clé privée ne quitte jamais la machine (coffre de secrets local, jamais dans Git, jamais transmise — même au hub).
- `AllowedIPs` segmentés pour limiter ce que chaque peer peut joindre (voir §5).

## 3. Plan d'adressage proposé

| Machine | Rôle | wg0 | Segment / remarques |
|---|---|---|---|
| VPS IONOS | hub | 10.66.0.1/24 | endpoint public, `net.ipv4.ip_forward=1` sur wg0 |
| PC fixe Pop!_OS | workstation | 10.66.0.10 | dev + recette |
| ThinkPad | workstation | 10.66.0.11 | mobile, endpoint dynamique (DDNS ou keepalive) |
| Serveur Xeon | compute | 10.66.0.20 | Ollama 11434 **uniquement** via wg0 |
| PC Windows RTX | compute | 10.66.0.21 | GPU, Ollama via wg0 |
| Raspberry Pi 5 | storage | 10.66.0.30 | Mother Storage (LOT 2), API mTLS via wg0 |
| Smartphone | client | 10.66.0.40 | PWA via gateway uniquement |

- `PersistentKeepalive = 25` sur les peers mobiles (ThinkPad, smartphone) derrière NAT.
- Plage réservée pour futurs nœuds : 10.66.0.100-10.66.0.254.

## 4. Identités, révocation, rotation

- Génération des clés **sur chaque machine** (`wg genkey`) ; la clé publique seule est déclarée au hub.
- Un **registre des peers** versionné (hors secrets) : nom, IP wg0, clé publique, rôle, date d'ajout, état (actif/révoqué).
- Révocation = retrait de la clé publique + reload `wg syncconf` + révocation du certificat mTLS Mother Connect correspondant (double couche).
- Rotation périodique (ex. annuelle) ou immédiate en cas de suspicion ; procédure documentée dans `MACHINE-IDENTITY.md` (V06B).
- Appairage initial **hors bande** : la clé publique du nouveau nœud est transmise via un canal déjà sûr (invitation mTLS V06B ou remise manuelle), jamais par email non chiffré.

## 5. Segmentation et pare-feu

Sur chaque peer, pare-feu `wg0` (nftables/iptables) :

- **Compute (Xeon, Windows)** : 11434 (Ollama) joignable uniquement depuis 10.66.0.0/24 ; jamais depuis Internet.
- **Storage (Pi 5)** : API Mother Storage (port dédié, ex. 3240) joignable uniquement depuis le segment workstation 10.66.0.10-11 + gateway 10.66.0.1.
- **Workstations** : ports internes (3210/3220/3230/8765) **loopback uniquement** (déjà le cas), plus joignables via wg0 entre workstations si besoin.
- **Gateway (VPS)** : 443 public (LOT 6), 51820/udp public (WireGuard), tout le reste drop. Le VPS ne route que wg0 ↔ gateway, jamais wg0 ↔ Internet directement pour les clients (pas de VPN "sortie Internet").
- Smartphone : accès **uniquement** au gateway 443 (PWA), pas d'accès direct aux services internes.

## 6. Déploiement par étapes (build contrôlé, après validation)

1. **Labo local** : 2 conteneurs/VM sur le PC fixe, hub + 1 peer, tests de connectivité, révocation, perte de keepalive. Aucun impact réseau réel.
2. **Hub IONOS en recette** : installation de wireguard sur le VPS, un seul peer de test (PC fixe), validation du tunnel, puis ajout progressif des machines.
3. **Généralisation** : un peer à la fois, chacun avec recette mTLS Mother Connect (V06B) avant d'ouvrir ses services.
4. **Durcissement** : audit des règles, rotation des clés, supervision (état des handshakes, `wg show`).

## 7. Diagnostics prévus

- `wg show` (handshakes, transferts), `ss -u -a` (51820), tests de latence intra-VPN, test de révocation (le peer révoqué ne doit plus pinguer), test de failover NAT (ThinkPad sur 4G).
- Journaux centralisés côté hub (connexions, sans contenu).

## 8. Garde-fous

mTLS Mother Link conservé au-dessus de WireGuard. Aucune API Mother/Ollama/Quant exposée sur Internet. Aucun changement des services actifs (3210/8765/3220/3230/11434) ni des pare-feu existants avant validation opérateur de ce plan. Aucune clé privée dans Git.
