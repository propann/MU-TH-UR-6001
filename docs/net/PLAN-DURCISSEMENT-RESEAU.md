# PLAN DE DURCISSEMENT RÉSEAU — PRÉPARÉ, **NON ACTIVÉ** (NET-01B LOT 02)

Contraintes mission : ne pas activer UFW avant (1) validation de la matrice
(MATRICE-FLUX-RESEAU.md), (2) vérification des interactions Docker (règles
iptables DOCKER dynamiques), (3) retour arrière préparé (PLAN-ROLLBACK.md).
Ne pas bloquer SSH sans autre méthode d'administration qualifiée (clé opérateur
+ console IONOS + tailnet Serve 443 existent → SSH peut être restreint mais pas
coupé brutalement). Ne pas activer LLMNR globalement. Aucun nouveau port Internet.

## 1. Politique proposée (à valider)

```
ufw default deny incoming / allow outgoing
ufw allow from LAN_SUBNET_IP/24 to any port 8765 proto tcp   # entrée Obsidian LAN
ufw allow from BETA_LAN_IP to any port 8767 proto tcp     # déjà nft, double filet
ufw allow in on tailscale0                               # mesh (22/443 restreints par ACL ts)
# 22 : restreindre à l'IP opérateur ou désactiver PasswordAuthentication + clé seule
# 631/1883/34901 : déjà loopback → rien à ouvrir
```

Avant activation : `iptables-save | grep DOCKER` (root) pour lire les règles Docker ;
tester `ufw --dry-run` ; garder une session admin ouverte (console/tailnet) ;
ne jamais bloquer sa propre session.

## 2. Interventions chiffrées (justification / gain / risque / commandes / qualification / rollback)

| # | Cible | Justification (fait) | Gain | Risque | Commandes | Qualification | Rollback |
|---|---|---|---|---|---|---|---|
| S1 | **8765 sans auth** (mesuré 200 sans identifiant) | tout le LAN peut causer des inférences + outils | ferme la surface LAN | si bridge exige le token, vérifier compatibilité | activer vérification `lan-token` côté bridge, ou UFW restreint | test depuis 2 postes LAN (avec/sans token) | remettre `entry_authentication: none` |
| S2 | sshd 0.0.0.0:22, PasswordAuthentication défaut | brute-force LAN/Internet | ferme attaque mdp | lock-out si mauvaise config | `PasswordAuthentication no`, `AllowUsers azoth`, clé seule | connexion clé OK depuis LAN + tailnet | remettre conf sshd + `systemctl reload sshd` |
| S3 | Coolify :8000 public (VPS, mesuré 200) | console orchestration exposée | réduit surface cloud | perte accès UI | restreindre au tailnet/IP opérateur (pare-feu IONOS ou Coolify) | `curl :8000` depuis IP non autorisée → refus | rouvrir |
| S4 | ACL tailnet (22/443 à tous) | nœuds non tagués | isolement cloud↔alpha | blocage pont IA si mal tagué | tags + `tag:cloud→tag:alpha:443` (proposition AUTH-01) | test pont IONOS→Alpha 443 avant/après | retirer tags/ACL |
| S5 | mosquitto anonyme (loopback) | futur IoT LAN | prêt pour mesh | — | `password_file` + `acl_file` + listener loopback explicite | `mosquitto_sub` anonyme refusé | retirer conf.d |
| S6 | mother-link crash-loop boot | 15 restarts (IP DHCP) | dispo | — | réservation DHCP ALPHA_LAN_IP (box) | 3 boots, 8767 UP | retirer réservation |
| S7 | incohérence SAN node-002 (Tailscale vs LAN) | handshake échouerait | com LAN fiable | — | réémettre cert SAN BETA_LAN_IP + empreinte | `openssl verify` + handshake test | remettre ancien cert |
| S8 | CA interne (remplace feuilles auto-signées) | pas de CRL/OCSP/rotation | révocation dynamique | migration certs | CA interne, émission par machine, révocation liste | recette 2 nœuds, révocation testée | garder feuilles + empreintes |

## 3. Ordre d'application proposé

S6 (dispo) → S7 (com LAN) → S2 (SSH) → S1 (8765) → S4 (ACL ts) → S3 (Coolify,
opérateur VPS) → S5 (MQTT, avant IoT) → S8 (CA, plus tard, sur branche feat/mother-link).
Jamais deux changements réseau le même jour sans recette entre les deux.
