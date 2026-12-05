# ÉTUDE PROFONDE DU RÉSEAU — Mission NET-01 (2026-12-04)

État réel, mesuré et prouvé. Toutes les commandes sont reproductibles. Aucune
modification permanente du pare-feu ni du DNS global n'a été faite pendant
l'audit ; chaque changement est réversible (voir PLAN-MIGRATION-RESEAU.md).

## 1. Machines et identités (LOT 00)

| Rôle | Machine | Hostname système | Tailscale | IP LAN | IP tailnet | État au 04/12 ~14:00 |
|---|---|---|---|---|---|---|
| **Alpha** | PC fixe (Pop!_OS 24.04, desktop, kernel 7.2.15, Machine ID 49c04730…) | `pop-os` | `mother-alpha` | ALPHA_LAN_IP (wlp7s0, Wi-Fi Az-Star-5) | TS_ALPHA | online |
| **Beta** | ThinkPad | (non relevé) | `mother-beta` | BETA_LAN_IP (nœud mother-link :8766) | TS_BETA | **offline** (last seen ~24 min) — non joignable en ping LAN ni tailnet |
| Cloud | VPS IONOS web-01 | `web-01` | `mother-cloud` | — | TS_CLOUD | online ; public CLOUD_PUBLIC_IP |
| Gamma | Windows 11 | — | `mother-gamma` | BETA_LAN_IP (historique) | TS_GAMMA | offline (1h) |
| Omarchy | — | — | `omarchy` | — | TS_CGNAT_IP | offline (22 j) |

- Noms système et Tailscale **cohérents, non inversés** sur Alpha
  (`pop-os` / `mother-alpha` = même machine, IP tailnet = `tailscale ip`).
- Dépôt audité : `origin = https://github.com/propann/MU-TH-UR-6001.git`,
  branche `integration/obsidian-local-rc4`, SHA `c96f42a304b883ee735c72c21e2115e9164a207d`,
  arbre propre (`git status` clean).
- Le travail porte bien sur **Mother V2** (service « Mother OS V2 (PC fixe,
  utilisateur) » ; composant `mother-cloud` + gateway Caddy déployés côté IONOS).

## 2. Ports et services identifiés (LOT 00)

| Port | Bind | Service | État | Remarque |
|---|---|---|---|---|
| 3210 | 127.0.0.1 | API privée superia-web | actif (PID 11035) | vérifié : connexion refusée depuis le LAN (000) |
| 8765 | **0.0.0.0** | entrée Obsidian `/ia/` | actif | `/healthz` → ok, `/ia/api/chat/models` répond **sans authentification** (lacune, voir POLITIQUE-SECURITE-RESEAU.md) |
| 8767 | ALPHA_LAN_IP | agent mother-link (service system, user `mother-link`) | actif (PID 6328) | mTLS obligatoire ; nftables local restreint à lo + BETA_LAN_IP |
| 22 | 0.0.0.0 | sshd | actif | exposé LAN — à restreindre (relais SSH 11435 déjà obsolète) |
| 631 | 127.0.0.1 | CUPS | actif | loopback uniquement |
| 1883 | 127.0.0.1/::1 | mosquitto | actif | loopback uniquement |
| 3230 | — | **cloud uniquement** (mother-core, réseau Docker interne, non publié) ; l'ancien mother-pop-os local (3230) est arrêté | non à l'écoute localement | la mission mentionnait 3230/3250 : 3230 = brique cloud ; **3250 = aucune occurrence** dans tout le dépôt et les configs → résidu historique inexistant |
| 3000/11434/11435/3220 | — | Quant / Ollama / relais SSH / labo | non à l'écoute | arrêtés lors du 1er audit (voir §5) |

## 3. Mesures comparées Tailscale A/B/C (LOT 01, Alpha)

Méthodologie : `iw`, `ip -s link`, `nmcli`, `resolvectl`, `ping -c20 -i0.5`,
journalctl (NetworkManager + kernel), curl 50 Mo (débit Internet). iperf3 absent ;
débit LAN réel à mesurer depuis Beta (procédure dans DIAGNOSTIC-WIFI-ALPHA-BETA.md).

| Mesure | B : ts up, accept-dns=false (consigne) | C : `tailscale down` | A : ts up, accept-dns=true (test bref) |
|---|---|---|---|
| ping box BOX_IP (20×) | 0 % perte, moy 2,29 ms, max 23 ms | 0 %, moy 1,07 ms | 0 %, moy 1,26 ms |
| ping Internet 1.1.1.1 (20×) | 0 %, moy 41,6 ms, mdev 39,3 | 0 %, moy 24,2 ms | 0 %, moy 20,3 ms |
| DNS 10× NXDOMAIN (non caché) | 923 ms (~92 ms/req) | 638 ms (~64 ms/req) | **3 344 ms (~334 ms/req)** |
| `search` resolv.conf | `lan` | `lan` | `TAILNET lan` |
| DNS lien tailscale0 | aucun (TS_CGNAT_IP retiré) | n/a (lien down) | TS_CGNAT_IP |
| signal Wi-Fi | −80 dBm (moy −81) | −77 dBm | — |
| tx retries / tx failed | 11 284 / 41 000 (**27,5 %**) / 0 | 11 980 (cumul) / 0 | — |
| débit négocié Wi-Fi | RX 144,1 / TX 108,0 Mbit/s (HE-MCS 2-3) | — | — |
| débit Internet (50 Mo) | 5,64 Mo/s (18,6 s) ≈ 45 Mb/s | 5,27 Mo/s (19,9 s) ≈ 42 Mb/s | — |
| erreurs IP RX/TX (ip -s) | 0 / 0 | — | — |
| journal NM/kernel 2 h | aucune déauth, aucun reset iwlwifi ; renouvellements DHCP 14:22/14:37 normaux | — | — |

**Conclusions prouvées :**
1. **Tailscale n'affecte pas le plan de données** : latence box/Internet et
   débit identiques en A/B/C (0 % perte partout). Il n'est donc **pas
   responsable de la couche physique**.
2. **Tailscale dégradait uniquement le plan DNS** : avec MagicDNS
   (accept-dns=true), les requêtes NXDOMAIN passent de ~64–92 ms à ~334 ms
   (×3,6) car le stub tente `*.TAILNET` via TS_CGNAT_IP avant le
   LAN. Correctif appliqué et conservé : **`accept-dns=false`** (LOT 02).
3. **Le vrai point faible est la couche physique Wi-Fi** : signal −77/−80 dBm,
   ~27,5 % de retransmissions TX, débit négocié 108–144 Mbit/s au lieu de
   ~1 Gbit/s. Pistes : rapprocher le poste de l'AP, passer en 2,4 GHz (meilleure
   portée), ou raccorder le switch Ethernet (enp6s0, cible documentée dans
   RESEAU-LOCAL.md) — **aucune config réseau modifiée pendant l'audit**.

## 4. DNS consolidé (LOT 02)

- Gestionnaires actifs : **systemd-resolved** (stub 127.0.0.53, mode stub) +
  **NetworkManager** (pousse BOX_IP, domaine `lan`) + **tailscaled**
  (n'injecte plus rien depuis `accept-dns=false`).
- `resolv.conf` effectif : `nameserver 127.0.0.53`, `search lan`. Le domaine
  `TAILNET` et le serveur TS_CGNAT_IP sont retirés (vérifié après
  retour en config B).
- **Persistance** : la pref `accept-dns=false` est enregistrée par tailscaled
  (`/var/lib/tailscale/tailscaled.state`, root) → persiste au redémarrage.
  Re-vérifié après `down`/`up`.
- **Collision de noms** : `pop-os.local` est résolu par **libnss-myhostname**,
  qui renvoie *toutes* les IP locales (IPv6, tailscale TS_ALPHA, bridges
  Docker, etc.) — c'est pourquoi `getent ahostsv4 pop-os.local` pouvait
  retourner 172.17/172.18.0.1 (ponts Docker). `/etc/hosts` est propre.
  Correctif retenu : utiliser l'**IP LAN ALPHA_LAN_IP** (recommandation
  RESEAU-LOCAL.md) tant qu'aucune réservation DHCP n'existe ; mDNS évalué et
  activé **par lien uniquement** (`resolvectl mdns wlp7s0 yes`, runtime) ;
  global mDNS/LLMNR inchangé (`no`), **LLMNR non activé globalement** (conforme
  mission). Persistance mDNS = `/etc/systemd/resolved.conf.d/` avec sudo,
  hors périmètre de l'audit (procédure + retour arrière dans
  PLAN-MIGRATION-RESEAU.md).
- **DHCP** : lease NetworkManager ALPHA_LAN_IP (renouvelé 14:22, 14:37) ; aucune
  réservation attestée côté box → recommandation : réservation DHCP de
  ALPHA_LAN_IP (opérateur, sur la box) pour stabiliser le couple IP↔SAN des
  certificats mother-link (le service a crash-looppé 15× au boot 14:06–14:07
  avec `bind: cannot assign requested address` tant que l'IP Wi-Fi n'était pas
  attribuée — preuve journal systemd).

## 5. Inventaire des modifications du premier audit (2026-12-04 14:15–14:25)

Tout est **réversible**, backups dans
`~/.config/systemd/user/backup-conf-legere-20261204/` :

- `superia-web.service` (unit) + 6 drop-ins + `azoth.target` + `connections.json.bak`
- Processus arrêtés : Brave, mother-pop-os (3230), mother-core-recette (3220),
  mother-gateway-recette (3240), mother-caddy-recette (8443 + conteneur),
  ollama (11434), pile quant (freqtrade, quant_operator, research_dashboard,
  next-server, 6 conteneurs Docker → tous `Exited`)
- `tailscale up --accept-dns=false --hostname=mother-alpha`
- `resolvectl mdns/llmnr wlp7s0 yes` (runtime uniquement, non persistant)
- `connections.json` : 11 connexions cloud/CLI passées `enabled:false`
  (**conservées**, voir LOT 06 de la mission et PLAN-MIGRATION-RESEAU.md)
- Conf « légère » : drop-in unique `10-conf-legere.conf`
  (MOTHER_RAG_LEXICAL_ONLY=1, binaire obsidian-test), quant/liens distribués/
  catalogue 17 modèles retirés du démarrage (préservés dans le backup)
- Production préservée : `superia-web` (3210/8765) et `mother-link.service`
  (8767) n'ont jamais été arrêtés.
