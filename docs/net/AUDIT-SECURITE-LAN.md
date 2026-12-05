# AUDIT SÉCURITÉ LAN — NET-01B LOT 02 (2026-12-04, lecture seule)

Faits mesurés vs hypothèses explicitement distingués. **UFW non activé** (ENABLED=no)
mais pare-feu partiel déjà présent via nftables `mother_link` (8767) et les binds
loopback. Aucune règle modifiée.

## 1. Règles effectives constatées

| Mécanisme | État | Détail |
|---|---|---|
| UFW | `ENABLED=no` (/etc/ufw/ufw.conf) | inactif ; user.rules existe mais non appliqué |
| nftables | table `inet mother_link` active (service mother-link-firewall) | 8767 : accept lo + BETA_LAN_IP, drop sinon (`~/mother-link-firewall.nft`) |
| nftables global | /etc/nftables.conf = coquille vide (table filter, chaînes vides) | pas de filtrage global |
| iptables | /etc/iptables/ vide ; règles DOCKER dynamiques tant que dockerd tourne | à inventorier (root) avant toute activation UFW |
| Docker | 2 bridges perso DOWN (freqtrade_default, quant-hyperliquid-local_default), 0 conteneur | isolation OK actuellement |
| Tailscale | ACL tailnet : 22/443 ouverts à tous les membres ; nœuds non tagués ; proposition `tag:cloud→tag:alpha:443` non appliquée | à durcir côté admin tailscale |

## 2. Expositions (mesuré ss v4+v6)

- **8765/tcp sur 0.0.0.0 sans authentification applicative** (`entry_authentication: none`,
  services.yaml:20) : `/healthz` 200, `/ia/api/chat/models` 200 depuis le LAN
  sans identifiant → tout client LAN peut causer des inférences et appeler des
  outils (`vault_search`, `memory_*`, `inbox_save`). **Lacune majeure S1.**
  Tokens `lan-token`/`obsidian-token` (~/.superia, 0600) : rôle non confirmé côté bridge.
- **22/tcp sur 0.0.0.0** : sshd, `KbdInteractiveAuthentication no`, PAM yes ;
  valeurs effectives déduites (root requis pour `sshd -T`) : PasswordAuthentication
  probablement yes (défaut), PermitRootLogin prohibit-password. À durcir :
  clé seule, `AllowUsers` opérateur, ou bind LAN restreint. **Ne pas bloquer SSH
  sans autre méthode d'administration qualifiée** (mission).
- 8767 : mTLS obligatoire (refus sans cert), nft restreint — ✅ correct.
- 1883 mosquitto : loopback, **anonyme accepté** (CONNACK 0 mesuré) — OK tant que
  loopback ; poser `password_file`+ACL **avant** toute exposition LAN/IoT.
- 631 CUPS : loopback ✅ (ne pas arrêter sans justification — mission).
- 34901 : loopback, propriétaire INCONNU (non attribuable sans root) — non arrêté.
- tailscale0 : 443 (Serve), 37023, 60318 — pont IA IONOS↔Alpha à préserver.

## 3. Certificats et secrets (métadonnées uniquement)

- mother-link : feuilles ECDSA P-256 auto-signées, 1 an (exp. 2027-11-28 /
  2027-12-03), empreintes SHA256 hors bande, ClientCA pool, TelemetryCA unique.
  Clés 0600, dirs 0700, /etc/mother-link 0750 root:mother-link.
  **Lacunes** : pas de CRL/OCSP/révocation dynamique, pas de rotation auto,
  pas de RBAC par identité (tout cert du pool = tous droits), incohérence SAN
  (node-002.crt SAN = TS_GAMMA Tailscale vs URL LAN BETA_LAN_IP:8766).
- Secrets : `vault.enc`+`.vault.key` 0600, tokens 0600, rclone gdrive (token masqué),
  clé `id_ionos_mother` **absente d'Alpha** (incident déploiement cloud). Aucun
  secret dans Git/connections.json (blacklist store.ts).

## 4. Politique de sécurité commune proposée (préparée, non appliquée)

Règles : seule 8765 publiée sur LAN (politique « une porte ») ; 3210/8767/11434/3000
restent loopback ou host-spécifique ; mTLS partout ; TLS jamais désactivé pour
contourner un certificat ; aucune API locale exposée sur Internet ; aucune IA sur
IONOS ; anti-SSRF (network-policy.ts) appliqué à tout nouvel endpoint ; prod/recette
séparées (3220/3250 labo). Déploiement : voir PLAN-DURCISSEMENT-RESEAU.md (matrice
validée + interactions Docker vérifiées + rollback prêt avant activation UFW).
