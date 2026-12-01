# WIREGUARD-NETWORK — Réseau privé Mother, hub VPS IONOS (LOT CLOUD-03 / RC3)

Date : 2026-12-01. Étude + préparation uniquement — **aucun pare-feu, route ou service actif modifié**.
Détail complémentaire : `WIREGUARD-ARCHITECTURE.md` (étude du 2026-12-01).

## 1. Décision

**WireGuard autonome, hub sur le VPS IONOS** (recommandation V06B figée). Tailscale = secours uniquement (dépendance control plane externe). Aucun WireGuard installé à ce jour sur les postes — déploiement à venir.

## 2. Plan d'adressage et clients

| Machine | wg0 | Rôle |
|---|---|---|
| VPS IONOS | 10.66.0.1/24 | hub, endpoint public, forward wg0 |
| PC fixe Pop!_OS | 10.66.0.10 | workstation |
| ThinkPad | 10.66.0.11 | workstation mobile (keepalive 25s) |
| Serveur Xeon | 10.66.0.20 | compute (Ollama wg0 only) |
| PC Windows RTX | 10.66.0.21 | compute GPU |
| Raspberry Pi 5 | 10.66.0.30 | storage server (RC4) |
| Smartphone | 10.66.0.40 | client PWA via gateway 443 |

Réserve futurs nœuds : 10.66.0.100–254.

## 3. Identités et appairage (réutilise V06B — aucun système concurrent)

- Paire de clés WireGuard **générée sur chaque machine** ; seule la clé publique est déclarée au hub ; la privée ne quitte jamais la machine (jamais dans Git, jamais transmise).
- Appairage initial hors bande via **invitation mTLS Mother Connect (V06B)**, jamais par canal non chiffré.
- Registre des peers versionné (nom, IP, clé publique, rôle, état) + registre mTLS V06B = autorité applicative.
- **Révocation** : retirer la clé publique (`wg syncconf`) + révoquer le certificat mTLS + retirer la clé SSH Coolify. Rotation annuelle ou immédiate sur suspicion.

## 4. Séparation des plans (obligatoire)

| Plan | Contenu | Règle |
|---|---|---|
| VPN | transport chiffré wg0 | privé |
| Applications | Mother Cloud, gateway PWA | via VPN, ou 443 via proxy pour le smartphone |
| Administration | Coolify, SSH, doctor | VPN/SSH uniquement |
| Calcul | Ollama 11434, jobs V06, Quant read-only | wg0 uniquement, **jamais exposé** |

Pare-feu `wg0` par segment (détail `WIREGUARD-ARCHITECTURE.md` §5) : compute 11434 joignable seulement depuis le VPN ; storage 3240 seulement depuis workstations+gateway ; VPS : 443 + 51820/udp publics, reste drop, pas de routage VPN→Internet.

## 5. Déploiement par étapes (après validation)

1. **Labo local** : 2 conteneurs, hub + peer, connectivité/révocation/keepalive.
2. **Hub IONOS recette** : wireguard sur le VPS + 1 peer de test (PC fixe).
3. **Généralisation** machine par machine, chacune appairée mTLS avant d'ouvrir ses services.
4. **Durcissement** : audit des règles, rotation, supervision `wg show`.

## 6. Garde-fous

Identités Mother Link et authentification applicative mTLS préservées. Aucune exposition directe d'Ollama, Quant, SQLite ou des API administratives. Aucun changement des services actifs (3210/8765/3220/3230/11434) ni des pare-feu existants avant validation opérateur. Aucune clé privée dans Git.
