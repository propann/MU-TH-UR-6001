# RAPPORT NET-03A — STABILISATION PHYSIQUE ET CONVERGENCE PRÉPARATOIRE

**Date** : 2026-12-04 · **Exécutant** : Vibe sur ALPHA · **Prérequis** : NET-01B/NET-02
Prod 3210/8765/8767 préservée (vérifié en fin de mission). Aucune nouvelle branche,
aucun force-push, aucun déploiement cloud, agent mother-link de production non modifié.

## GATE 0 — Préservation ✅

- Distants : `develop` = 53424d3, `main` = c1abba0. 4 commits locaux RC4 non publiés :
  299f2d1, ec49a78, 9d54117, a12daf5 (docs uniquement, scan privé = **0 secret**).
- Build **8cce291** : artefact `mother-release-8cce291.tar.gz`, sha256 vérifié
  `5ebfafe2…9695` = MANIFEST ✅.
- Productions actives : superia-web (3210/8765) + mother-link (8767) ✅.
- Données V2 préservées : install `~/.local/share/mother-pop-os` + 27 backups `.bak-*`.

## LOT 1 — Diagnostic Wi-Fi approfondi (wlp7s0) ✅

| Élément | Valeur mesurée |
|---|---|
| Carte | Intel **AX210/AX1675 2×2** Wi-Fi 6E (PCI 07:00.0) |
| Pilote / firmware | iwlwifi 7.2.15-76070215 / **89.f7dcb3ee.0** ty-a0-gf-a0-89 |
| Antennes | TX 0x3 / RX 0x3 (2×2 utilisées) |
| Power save | **off** (pas en cause) |
| AP | BSSID `AP_BSSID`, SSID **Az-Star-5**, 5520 MHz = **canal 104** |
| Canal 104 | 22,0 dBm, **(no IR, radar detection)** → **canal DFS** : un radar force un changement de canal → piste d'instabilité |
| RSSI | −79 dBm (avg −80) |
| Débits négociés | 144,1 Mb/s TX/RX (HE-MCS 1–3, 80 MHz) |
| Retransmissions | 25 800 cumul (~24/s), 0 failed |
| Déauth kernel (24 h) | **0** → pas de reconnexions radio réelles |
| Reconnexions NM (24 h) | 203 transitions d'état (boot + renewals DHCP 15 min), pas de deauth |
| Latence box (repos) | med 0,98 ms, p95 83 (spikes radio sporadiques), max 98 |
| Latence box (sous charge 50 Mo) | med **2,25 ms**, p95 12,5, max 16,7 → **pas de bufferbloat vers la box** |
| Latence Internet | med 18,9 ms, p95 31, max 131 |
| Pertes | 0 % (box + Internet) |
| Débit descendant / montant | **52–88 Mb/s** / **~8 Mb/s** (asymétrie liaison Internet) |

**Distinction** : saturation **radio** (RSSI faible, retries, canal DFS) + liaison
Internet à upload faible (~8 Mb/s) ; **pas** de bufferbloat local. Aucun changement
pilote/radio durable (pas de preuve suffisante ; mission).

## LOT 2 — Ethernet enp6s0 ⏳ (câble non branché)

`NO-CARRIER`, Speed/Duplex inconnus, auto-neg on. **Procédure de qualification**
quand l'opérateur branche le câble : `ethtool enp6s0` (carrier, vitesse, duplex) →
DHCP (`nmcli dev show enp6s0`) → routes (`ip route`) → ping box med/p95 + pertes →
débits up/down (curl/httpbingo) → comparer avec le tableau Wi-Fi ci-dessus.
Wi-Fi **non désactivé**, priorités réseau non modifiées avant qualification.

## LOT 3 — Plan d'adressage (privé) ✅

| Machine | Interface | MAC | IP actuelle | IP tailnet | Réservation proposée |
|---|---|---|---|---|---|
| ALPHA | wlp7s0 (Wi-Fi) | MAC_WIFI | ALPHA_LAN_IP (DHCP) | TS_ALPHA | **ALPHA_LAN_IP** (stabilise Listen/SAN mother-link) |
| ALPHA | enp6s0 (Ethernet) | MAC_ETH | — (DOWN) | — | réservation **séparée** (MAC différente) après qualification LOT 2 |
| BETA | — | MAC_BETA (ARP STALE sur .128) | BETA_LAN_IP (hist.) | TS_BETA | BETA_LAN_IP |
| GAMMA | — | — | BETA_LAN_IP (hist., **conflit avec Beta**) | TS_GAMMA | à réattribuer (hors .128) |
| box | — | MAC_XX | BOX_IP | — | — |
| pi5 / win11 | — | — | OLD_LAN_IP / .100 (**obsolètes**, machines.json) | — | à mettre à jour |

Conflit Beta/Gamma : entrée ARP `.128` encore STALE, 0 réponse ICMP → **historique,
non actif**. Certs/SAN préservés (réservation .132 = IP actuelle → aucun changement
de certificat nécessaire). Aucune IP historique imposée arbitrairement.

## LOT 4 — Diagnostic crash-loop Mother Link ✅ + plan de correction (préparé, non appliqué)

- **Cause prouvée** : 70× `bind: cannot assign requested address` sur
  `ALPHA_LAN_IP:8767` — l'unit a `After/Wants=network-online.target` mais ce target
  ne garantit pas l'attribution DHCP Wi-Fi ; `Restart=on-failure RestartSec=5s` →
  crash-loop agressif au boot (NRestarts=15, puis UP à 14:07:26).
- **Correction proposée** (drop-in system, à installer avec sudo en NET-03B) :
  `ExecStartPre` attendant l'IP autorisée sur wlp7s0 (boucle bornée ~60 s),
  `RestartSec=10`, `StartLimitIntervalSec=300 StartLimitBurst=10` (backoff borné),
  écoute toujours sur IP explicite (jamais de wildcard — refusé par le binaire),
  mTLS conservé.
- **Tests prévus** : démarrage avant disponibilité réseau, perte réseau, retour réseau,
  état de disponibilité réel (`/v1/node` state), aucune écoute non autorisée.
- Agent de production **non modifié** pendant NET-03A ✅.

## LOT 5 — Bande passante ✅ + politique proposée

- Trafic Mother identifié : polling dashboard 30 s (`page.ts:1639`), heartbeat
  process-runner, timer matrice UI ; **aucune sonde réseau répétitive côté serveur** ;
  transferts lourds = synchros coffre (rclone), backups (restic), téléchargements de
  modèles (ollama pull), assets.
- Mesures : sous transfert 50 Mo, latence box med 2,25 ms (interactif préservé).
- **Politique proposée** : interactive prioritaire (chat/SSH) ; rate-limit sur
  transferts lourds (modèles, backups, synchro) en heures creuses ; pas de nouveau
  gestionnaire réseau ; réutiliser le rate-limit agent + files d'attente bornées.

## LOT 6 — Préparation convergence V2 ✅ (rien écrasé)

- Environnement develop de référence : artefacts 8cce291 vérifiés ; procédure de
  worktree develop documentée (aucun écrasement de RC4).
- Démarrage permanent 3230 : paramètres identifiés — `~/.local/bin/mother-start.sh`
  (port 3230 si libre, node ≥ 22.5, `SUPERIA_HOME=$APP/var/lib/mother`, lien
  node-002 via `TS_GAMMA:8767`), autostart `mother-pop-os-user.desktop`,
  `INSTALLED.json` (gitSha bbff5ad4, rollback `.bak-*`).
- Transfert sélectif vers develop préparé : 20 fichiers docs NET-01/01B/02/03A
  (liste dans le commit) — **non publié** (rapports privés hors dépôt public).

## Blocages opérateur

1. sudo requis : `sudo ss -tlnp | grep 34901`, `sudo nft list ruleset`, installation
   du drop-in mother-link (LOT 4), réservations DHCP sur la box (LOT 3).
2. Câble Ethernet à brancher pour LOT 2.
3. Clé `id_ionos_mother` pour le runtime VPS ; credentials SSE pour le pont authentifié.
4. Beta offline pour les tests mTLS distants.

## Rollback

PLAN-ROLLBACK.md (inchangé, toujours valide). Aucune modification système faite
dans NET-03A : mesures + documentation uniquement.
