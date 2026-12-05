# MATRICE DES FLUX RÉSEAU — ALPHA — NET-01B LOT 02/03 (2026-12-04)

Écoutes mesurées (`ss -tlnp -u`, IPv4+IPv6) et règles de filtrage lisibles.
UFW `ENABLED=no` **ne signifie pas l'absence de pare-feu** : la table nftables
`inet mother_link` (fichier `~/mother-link-firewall.nft`, service
`mother-link-firewall.service` actif) filtre déjà le port 8767 (accepte `lo` +
`BETA_LAN_IP`, drop le reste). Docker injecte ses propres règles iptables tant
que dockerd tourne (bridges DOWN, 0 conteneur).

## 1. Écoutes actuelles (fait mesuré)

| Port | Bind | Process/service | Exposition | Flux autorisé souhaité |
|---|---|---|---|---|
| 3210/tcp | 127.0.0.1 | superia-web (11035) | loopback | local uniquement ✅ |
| 8765/tcp | **0.0.0.0** | superia-web (11035) | **LAN ouvert, sans auth** | clients Obsidian du LAN (`/ia/`) — à restreindre/authentifier |
| 8767/tcp | ALPHA_LAN_IP | mother-link (6328) | LAN, **mTLS + nft (lo, BETA_LAN_IP)** | nœud Beta uniquement ✅ |
| 22/tcp | 0.0.0.0 + [::] | sshd | **LAN + Internet si box forward** | admin opérateur (clé) — restreindre |
| 1883/tcp | 127.0.0.1 + [::1] | mosquitto | loopback ✅ | local + futur IoT (auth à poser avant LAN) |
| 631/tcp | 127.0.0.1 + [::1] | cupsd | loopback ✅ | local |
| 34901/tcp | 127.0.0.1 | INCONNU (hypothèse system76) | loopback | local |
| 53 | 127.0.0.53/.54 | systemd-resolved | stub local ✅ | DNS via box BOX_IP, `search lan` |
| 443, 37023, 60318/tcp + 41641/udp | TS_ALPHA%tailscale0 | tailscaled | tailnet | mesh + Serve 443 (pont IA IONOS↔Alpha à **préserver**) |
| 5353/udp | multicast | avahi | LAN mDNS | `pop-os.local` |
| 8766/8787/8790/11434/3000/3220/3230/3240/8443 | — | — | **non à l'écoute** (arrêtés) | — |

Cloud (mesuré NET-01, lecture seule) : CLOUD_PUBLIC_IP ouverts **22/80/443/8000** ;
fermés 8443/3230/11434/5432/6379/9000/51820udp. Domaine
`CLOUD_DOMAIN` (LE) → Traefik → gateway Caddy (basic auth) →
mother-core :3230 interne.

## 2. Matrice des flux autorisés (cible, à valider avant activation pare-feu)

| Source | Destination | Port/proto | Usage | État |
|---|---|---|---|---|
| LAN (LAN_SUBNET_IP/24) | Alpha | 8765/tcp | entrée Obsidian `/ia/` | ouvert, **auth à ajouter** |
| Beta BETA_LAN_IP | Alpha | 8767/tcp mTLS | Mother Link LAN | ✅ nft |
| Alpha | Beta BETA_LAN_IP:8766 | mTLS | Mother Link vers nœud distant | sortant ✅ |
| Alpha | cloud (CLOUD_PUBLIC_IP / CLOUD_DNS_PROVIDER) | 443/tcp sortant | gateway cloud, coffre, coordination | sortant ✅ (préserver pont IA IONOS↔Alpha) |
| machines tailnet | Alpha | 443 (Serve) / 22 | admin + pont cloud→Alpha | tailnet ✅ |
| opérateur | Alpha | 22/tcp | admin SSH | à restreindre (clé seule, IP connue) |
| Alpha | Internet | 443/80 sortant | DNS amont, paquets, LE | sortant ✅ |
| LAN | Alpha | 22/631/1883/34901 | — | **à bloquer entrant** (loopback déjà) |
| Internet | Alpha/VPS | nouveau port | — | **interdit** (mission) |

## 3. WiFi/Tailscale — synthèse des mesures (LOT 03, Alignement 03)

- Configs comparées (NET-01) : **A** accept-dns=true, **B** accept-dns=false
  (retenue), **C** tailscale down. Latence box/Internet et débit **identiques**
  A/B/C (0 % perte) → Tailscale n'impacte pas le plan de données.
- DNS : A = ~334 ms/req (MagicDNS), B = ~92 ms, C = ~64 ms → **B conservée**
  (persistante via prefs tailscaled). Noms `*.ts.net` non résolus localement en B
  → accès nœuds par IP 100.x (compromis documenté).
- Radio : signal −77/−80 dBm, retries ~27 % (cumul), **ping flood 100× : 0 % perte
  mais latence ×10 (moy 10,4 ms, max 96 ms)** → anomalie sous charge = couche
  radio/bufferbloat, origine exacte à déterminer (canal 5520 MHz, congestion?).
- Distinction faite : DNS = MagicDNS (corrigé) · radio = signal faible/retries ·
  routage = inchangé A/B/C · saturation = débit ~42–45 Mb/s vs ~1 Gb/s théorique.
- Autres appareils du LAN : non instrumentables depuis Alpha (Beta offline) —
  à vérifier visuellement lors du prochain test Beta (procédure DIAGNOSTIC-WIFI-ALPHA-BETA.md).
- Wi-Fi vs Ethernet : enp6s0 DOWN (switch non branché) — cible : Ethernet
  prioritaire (RESEAU-LOCAL.md). Mesure Wi-Fi↔Ethernet à refaire après branchement.
