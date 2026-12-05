# RAPPORT NET-02 — CONVERGENCE, STABILISATION ET QUALIFICATION RÉSEAU

**Exécutant** : Vibe sur ALPHA · **Date** : 2026-12-04 · **Réf** : commits locaux
299f2d1 / ec49a78 / 9d54117 (branche `integration/obsidian-local-rc4`, non publiés) ·
build qualifié **8cce291da8a…** (develop, release consolidée 06).
Rapport privé : les détails sensibles restent hors dépôt. Prod 3210/8765/8767
préservée pendant toute la mission (vérifié en fin de lot).

## GATE 0 — Gouvernance ✅

- Distants (ls-remote) : `develop` = **53424d3**, `main` = c1abba0 ; la branche
  rc4 n'existe pas côté distant (tag archive seul) → commits 299f2d1/ec49a78/9d54117
  **locaux, non publiés** (3 ahead). Aucun force-push, aucune nouvelle branche.
- Contenu des 3 commits : 21 fichiers, +1288 lignes, **docs uniquement** ; scan
  secrets (clés privées, api_key, tokens) négatif — seules des mentions textuelles.
- 11 clones préservés, stashes intacts, aucun reset/clean.

## LOT 1 — Stabilisation physique (mesures ALPHA, wlp7s0 / Az-Star-5) ✅

| Mesure | Valeur | Commentaire |
|---|---|---|
| RSSI | **−79 dBm** (avg −80, [-79,-82]) | faible → MCS bas |
| Fréquence / canal | 5520 MHz = **canal 104**, 80 MHz | |
| Débit négocié | 144,1 Mb/s TX/RX (HE-MCS 1–3, NSS 1–2) | vs ~1 Gb/s théorique |
| Retransmissions | 25 800 cumul, **0 failed** | ~24 retries/s en continu |
| Erreurs pilote (6 h) | **0** (journalctl -k iwlwifi) | pas de faute pilote |
| Latence box 100× | med **1,03 ms**, p95 13,5, max 88,4 | spikes Wi-Fi |
| Latence Internet 100× | med **18,9 ms**, p95 31, max 131 | |
| Pertes | **0 %** (box et Internet, 50–100 paquets) | |
| Débit descendant | **52–88 Mb/s** (50 Mo en 9,5–16 s) | |
| Débit montant | **~8 Mb/s** (5 Mo POST) | asymétrie up/down marquée |
| Tailscale down (fenêtre courte) vs up | **identique** (0 % perte, box 1,24 ms, net 25,3 ms, DNS ~67 ms/req, down 52 Mb/s) | aucun impact plan de données |
| Pont cloud après remise up | `pong mother-cloud (TS_CLOUD) via DERP CLOUD_PUBLIC_IP:41641 in 53–79 ms` ; Serve 443 écoute sur tailscale0 | ✅ préservé |

**Conclusion** : l'anomalie vient de la **couche radio** (RSSI −79, retries
continus, latence ×10 sous charge), pas de Tailscale ni du routage. Ethernet
enp6s0 = NO-CARRIER (câble non branché) → comparaison Wi-Fi/Ethernet à refaire
après branchement (Q10). Pas de modification durable pilote/routes/DNS.

## LOT 2 — Convergence V2 ✅

- **Pourquoi 3230 est arrêté** : service autostart « Mother OS V2 » démarré
  14:06:40 (écoute 127.0.0.1:3230), **stoppé proprement 14:12:21 (status=0)**
  lors du ménage NET-01 — pas un crash. `INSTALLED.json`: gitSha bbff5ad4, port
  3230, rollback via `.bak-*` (27 backups présents).
- **Recette 3250 qualifiée** : build `8cce291da8a…` (0.20.0, dirty:false) extrait
  de `mother-release-8cce291.tar.gz` (sha256 manifeste `5ebfafe2…` vérifié), lancé
  sur 127.0.0.1:3250 → `/healthz` = `ok:true, build.sha=8cce291da8a…` ✅, puis
  arrêté. **Prod 3210/8765 non touchée** (healthz ok, 8765 LAN 200 en fin de lot).
- Divergence à traiter en NET-03 : prod exécute rc4 @ 9d54117, référence qualifiée
  = develop @ 8cce291.

## LOT 3 — Registre des machines ✅

- `machines.json` : pi5 **OLD_LAN_IP**, win11 **OLD_LAN_IP** → IP obsolètes
  (LAN actuel LAN_SUBNET_IP/24), à mettre à jour (non modifié).
- Conflit Beta/Gamma sur BETA_LAN_IP : entrée ARP présente (MAC
  `MAC_BETA`, état DELAY) mais **0 réponse ICMP** → conflit historique,
  non actif actuellement. Beta offline (no reply tailscale).
- **Réservations DHCP proposées** (à poser sur la box par l'opérateur) :
  Alpha ALPHA_LAN_IP (fixe, SAN cert + Listen mother-link), Beta BETA_LAN_IP.
- Identités crypto et hostnames inchangés ✅.

## LOT 4 — Mother Link RC4 qualifié ✅

- **Crash-loop prouvé dans les journaux** : 70× `bind: cannot assign requested
  address` sur `ALPHA_LAN_IP:8767` au boot (NRestarts=15) — cause = Listen sur IP
  Wi-Fi DHCP non encore attribuée. Service UP depuis 14:07:26. Correctif =
  réservation DHCP (LOT 3) ou écoute sur IP stable.
- **mTLS** : sans cert client → handshake refusé (HTTP 000) ✅ ; avec
  `identity.crt` → 200 ✅. `/v1/node` → node-001, protocol 1, capacity 1.
- **Disponibilité Ollama** : ollama arrêté → state `degraded`, healthz 503 ;
  ollama démarré temporairement → state **`online`**, `authorizedModels:7` ✅
  (puis remis à l'état initial, arrêté).
- **Inférence réelle** : POST /api/chat `qwen3:8b` via mTLS → réponse « OK » en
  21 s (chargement inclus) ✅ ; modèle non allowlisté (`qwen3:14b`) → refus
  « modèle non autorisé » ✅. Ollama jamais exposé sur le LAN (127.0.0.1:11434).
- **Reconnexion** : fenêtre tailscale down/up OK, pont cloud rétabli (LOT 1).
- Jamais de désactivation de la validation TLS ✅.

## LOT 5 — Sécurité ✅ (avec blocage)

- nftables `inet mother_link` : service actif + fichier source (8767 → lo +
  BETA_LAN_IP uniquement) ✅ ; ruleset noyau non lisible sans root.
- 8767 sans cert → refus ✅ (LOT 4). 8765 : **toujours sans auth** (200 LAN) —
  proposition préparée : vérification optionnelle du `lan-token` côté bridge,
  exigeable uniquement sur `/ia/api/*` sensibles, compatible clients historiques
  (healthz reste ouvert). Non appliquée (attente validation).
- SSH : durcissement préparé (`PasswordAuthentication no`, `AllowUsers azoth`,
  clé seule) **non appliqué** pour ne pas bloquer l'accès actuel ; accès actuel
  (clé + PAM) préservé.
- Coolify `:8000` : **exposé publiquement** (302→login mesuré) → à restreindre
  (tailnet/IP opérateur) côté VPS, action opérateur.
- Mosquitto (1883) et CUPS (631) : loopback, **conservés** ✅.
- **Blocage** : port **34901** non attribuable sans root → commande opérateur :
  `sudo ss -tlnp | grep 34901` / `sudo lsof -i :34901` (hypothèse :
  system76-power PID 1424 ou pop-transition PID 5853, port éphémère loopback).
- UFW non activé (matrice + rollback requis d'abord) ✅ conforme mission.

## LOT 6 — Cloud ✅ (lecture seule, aucun déploiement)

- Vivant : `CLOUD_DOMAIN/healthz` = **OK** ; Coolify
  `CLOUD_PUBLIC_IP:8000/api/health` = OK (UI 302). Ports ouverts mesurés : 22/80/443/8000.
- **SHA réellement déployé** : 922c1f2 selon docs (RELEASE-SPRINT-02) ; release
  d8e74c1 prête non déployée. Vérification runtime VPS impossible depuis Alpha
  (clé `id_ionos_mother` absente) → **blocage opérateur**.
- **Chemin IONOS→Alpha** : tailnet (pong 53 ms via DERP) + Serve 443 sur
  TS_ALPHA (écoute confirmée) ; ACL tailnet à restreindre (`tag:cloud→tag:alpha:443`).
- **Dépendance MagicDNS** : avec `accept-dns=false`, `*.ts.net` non résolus
  localement (mesuré « not found ») → le gateway cloud doit résoudre via DNS
  Docker TS_CGNAT_IP (documenté NETWORK-11). Remplacement futur par
  communications applicatives sortantes (ADR-V2), sans nouvelle app Coolify.
- **Streaming IA authentifié (SSE)** : blocage — credentials opérateur requis.

## LOT 7 — Coffre (inventaire, aucune migration) ✅

- Existant : `knowledge.sqlite` (tables chunks/conversations/memories/metadata),
  remote rclone `gdrive` (autorité Drive), `azoth-vault.service` **failed**
  (« mount not ready » — aucun montage rclone actif localement), volume cloud
  `mother-vault` quasi vide (8 Ko, read-only recette), restic préparé non exécuté.
- Protocole de qualification multi-écrivains sur **données fictives** à préparer
  en NET-03 (conflits preserve-both, versions, hors connexion, sauvegardes
  indépendantes). Coffre réel non migré ✅.

## LOT 8 — Qualification finale

| Critère | État |
|---|---|
| Stabilité réseau physique | ✅ mesurée (anomalie radio identifiée, pas de pertes, pas d'erreurs pilote) |
| DNS indépendant par poste | ✅ `accept-dns=false`, `search lan`, stub resolved |
| Mother V2 en recette (3250) | ✅ build 8cce291 healthz OK |
| mTLS intermachines | ✅ testé local (8767); Beta offline → à refaire avec Beta |
| Pont IA cloud | ✅ pong tailnet 53 ms; Serve 443 up |
| Pas de régression prod | ✅ 3210/8765 up, healthz OK |
| Pas de fuite de données | ✅ scan secrets négatif; rapports privés hors dépôt |
| Identités/versions cohérentes | ⚠️ divergences documentées (C-05…C-10) |
| Rollbacks | ✅ PLAN-ROLLBACK.md |

## Proposition de passage en production (NET-03) + feuille de route

1. Poser les réservations DHCP (Alpha .132, Beta .128) sur la box → corrige le
   crash-loop boot de mother-link.
2. Réconcilier la version : qualifier 8cce291 sur toute la flotte, puis décider du
   merge rc4 → develop (validation humaine, jamais de réintégration aveugle).
3. Auth 8765 (token optionnel puis exigé sur routes sensibles) + durcissement SSH
   par clés + restriction Coolify :8000 + ACL tailnet taguées.
4. Corriger le SAN node-002 (LAN vs Tailscale) + CA client ts-alpha.
5. Reconstruire la synchro du coffre (montage rclone, puis bisync vers
   `mother-vault`) avec qualification multi-écrivains fictive d'abord.
6. Brancher le switch Ethernet (enp6s0) et refaire les mesures Wi-Fi/Ethernet.
7. Activer UFW selon PLAN-DURCISSEMENT-RESEAU.md (matrice validée + rollback prêt).
8. Identifier 34901 avec sudo (commande ci-dessus).

**Blocages** : sudo (34901, nft ruleset), clé `id_ionos_mother` (runtime VPS,
déploiement cloud), credentials SSE (test pont authentifié), Beta offline (tests
LAN mTLS distants), câble Ethernet non branché.
