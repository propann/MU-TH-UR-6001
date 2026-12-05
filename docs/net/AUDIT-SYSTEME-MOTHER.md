# AUDIT SYSTÈME MOTHER — RAPPORT CONSOLIDÉ NET-01B (2026-12-04/05)

Mode : **audit lecture seule**. Aucune suppression, aucun déploiement, aucune
nouvelle branche, aucun secret publié (existence/permissions seulement pour les
données privées — les rapports détaillés sensibles restent hors dépôt).
Sources : mesures directes Alpha + rapports des sous-agents `audit-mother-link`,
`audit-cloud-ionos` (NET-01), `clones-modeles`, `docker-conf`, `build-arch` (NET-01B).

## 1. Inventaire physique et logique des machines (Alignement 01)

| Identité | Machine physique | Hostname | Tailscale (crypto) | IP LAN | IP tailnet | Rôle | Capacités |
|---|---|---|---|---|---|---|---|
| **ALPHA** | Station fixe Pop!_OS 24.04 (Xeon E5-2690 v3, 16 Go RAM, GPU 8 Go) | `pop-os` | `mother-alpha` | ALPHA_LAN_IP (wlp7s0) | TS_ALPHA | **Unique poste de dev actif**; prod Mother locale | superia-web 3210/8765, mother-link 8767, Ollama (arrêté), Docker, TTS |
| **BETA** | ThinkPad | (non relevé) | `mother-beta` | BETA_LAN_IP | TS_BETA | Portable, nœud secondaire mother-link :8766 | RTX 4060 Ti 16 Go (hist.), 9 modèles servis via lien mTLS; **offline pendant l'audit** |
| **GAMMA** | Station de calcul Windows | — | `mother-gamma` | BETA_LAN_IP **historique (conflit avec Beta documenté)** | TS_GAMMA | Calcul distribué | offline 1h+ au moment de l'audit |
| **CLOUD** | VPS IONOS web-01 (Debian 12) | `web-01` | `mother-cloud` | CLOUD_PUBLIC_IP (public) | TS_CLOUD | Coffre maître, auth, coordination, admin | **Aucune IA (règle absolue)**; Traefik+Coolify+gateway+mother-core |
| pi5 | Raspberry Pi 5 | — | — | OLD_LAN_IP | — | Arène SSH (machines.json) | console matérielle, pas de GPU |

**Contradictions d'identité recensées** : inversion historique des noms
Tailscale alpha/beta (corrigée par PR #31, documentée NOSTROMO-NETWORK.md) ;
Gamma a possédé BETA_LAN_IP en même temps que Beta (conflit LAN documenté) ;
noms actuels cohérents (vérifiés : `tailscale ip` = TS_ALPHA = `mother-alpha`
= ce poste). **Table de correspondance unique = le tableau ci-dessus.** Aucun
hostname/certificat modifié (conforme mission).

## 2. Matrice des versions installées (Alignement 02)

| Composant | Version/SHA réellement exécuté ou déployé | Source |
|---|---|---|
| **Référence de build qualifiée** | `develop` @ **8cce291** (merge PR #58, 2026-12-04 12:55 UTC, super-ia 0.20.0, recette **3250** qualifiée, CI 14/14, 469/469 tests) | git + DEPLOY-bbff5ad-ALL-MACHINES.md (clone -vibe) |
| Prod locale SuperIA active | clone `-obsidian-test`, branche `integration/obsidian-local-rc4` @ **299f2d1** (1 commit local non publié devant origin c96f42a), superia-web PID 11035, ports 3210/8765 | systemctl + ss + /proc/11035 |
| mother-link | paquet dpkg **0.1.0~rc4**, service actif PID 6328, écoute ALPHA_LAN_IP:8767 | dpkg + systemctl |
| Instance V2 mother-pop-os | installée (super-ia 0.20.0, gitSha bbff5ad), `INSTALLED.json` port 3230, **arrêtée**, 27 backups `.bak-*` | ~/.local/share/mother-pop-os |
| Cloud IONOS | dernier SHA déployé **922c1f2** ; release prête **d8e74c1** non déployée ; déploiement suspendu (incident SSH publickey, clé `id_ionos_mother` absente d'Alpha) | RELEASE-SPRINT-02.md |
| Beta | paquet `mother-release-8cce291.tar.gz` (38,7 Mo, MANIFEST sha256 `5ebfafe2…`) présent dans `~/.local/share/mother-releases/8cce291/`, doc « transmis à Beta (actif, direct) » — **moyen de transport non démontré** (aucune commande scp/rsync/taildrop tracée) | artefact + docs |
| Clone principal `MU-TH-UR-6001` | develop local **22eb2d4**, 563 commits derrière origin/develop (8cce291), 2 stashes, 1 fichier modifié | git |

**Divergence clé documentée** : la prod locale exécute la branche
`integration/obsidian-local-rc4` (clone obsidian-test) alors que la **référence
de release qualifiée est develop @ 8cce291** — à réconcilier avant toute livraison.
**Écart cwd** : PID 11035 a `cwd=/home/azoth/MU-TH-UR-6001/components/super-ia`
(clone principal) mais ExecStart pointe vers `-obsidian-test` (lancement manuel
ou unité modifiée non journalisée — hypothèse).

**Ports 3230/3250 expliqués** : 3230 = backend par défaut de l'instance V2
mother-pop-os (INSTALLED.json) **et** brique cloud `mother-core:3230` (Docker
interne, non publié) — non à l'écoute localement (V2 arrêtée). 3250 = port de la
**recette locale isolée** (docs du clone -vibe uniquement ; aucun bind en dur,
non à l'écoute). Ni l'un ni l'autre n'est actif actuellement.

## 3. Synthèse des lots NET-01B

- **LOT 01 services** → INVENTAIRE-SERVICES.md (classification
  indispensable/facultatif/historique/redondant/inconnu/candidat).
- **LOT 02 sécurité réseau** → MATRICE-FLUX-RESEAU.md + AUDIT-SECURITE-LAN.md +
  PLAN-DURCISSEMENT-RESEAU.md (préparé, **non activé**).
- **LOT 03 WiFi/Tailscale** → mesures NET-01 (A/B/C) + complément NET-01B :
  ping flood 100× → 0 % perte mais latence ×10 (moy 10,4 ms, max 96 ms) =
  **anomalie radio/bufferbloat sous charge**, origine exacte à déterminer ;
  retries ~24/s en continu ; `accept-dns=false` conservé ; pont IA IONOS↔Alpha
  préservé (tailscaled up, Serve 443 actif).
- **LOT 04 clones** → INVENTAIRE-CLONES-GIT.md (11 répertoires, 2 familles :
  clones autonomes vs worktrees liés au dépôt principal).
- **LOT 05 modèles IA** → INVENTAIRE-MODELES-IA.md (8 modèles ollama, 33 Go,
  **0 blob orphelin réel**, 3 GGUF = blobs ollama identiques par sha256,
  aucun modèle chargé (ollama arrêté), 9 cibles distantes node-002).
- **LOT 06 Docker/auxiliaires** → 8 conteneurs tous arrêtés, 16 images (10,2 Go),
  3 volumes (dont 1 orphelin), mosquitto loopback anonyme (auth à poser avant
  toute exposition LAN), CUPS loopback, TTS Piper 237+269 Mo préservés.
- **LOT 07 configs** → 4 domaines séparés (fournisseurs IA / intermachines /
  cloud / local) ; 11 connexions cloud **préservées désactivées** + rollback ;
  écarts dépôt↔runtime documentés (rack.yaml « active » vs ollama arrêté ;
  chemin unité déployé ≠ dépôt).
- **LOT 08 architecture cible** → ADR-MOTHER-LINK-V2.md + profils ALPHA/BETA/
  GAMMA/CLOUD dans PLAN-CONSOLIDATION-SYSTEME.md.

## 4. Alignements 05–07 (résumés, détails dans les plans)

- **05 Configurations** : séparation en 8 catégories — conf commune Mother /
  identité privée par machine / capacités matérielles / préférences utilisateur /
  transports / secrets / état runtime / configurations historiques. Pas de
  duplication de moteurs.
- **06 Coffre** : maître dans le cloud (volume `mother-vault`, Traefik/gateway),
  copies locales complètes ou sélectives par machine autorisée ; fonctions
  existantes à étudier avant tout nouveau moteur : rclone `gdrive` (autorité
  actuelle), manifests SHA256+mtime, politique conflits preserve-both, montage
  `azoth-vault.service` (actuellement en échec « mount not ready »), sauvegardes
  restic côté cloud (préparées, non exécutées). Hors connexion prévu (copie
  locale + synchro à la reconnexion).
- **07 Profils** : ALPHA dev/intégration/calcul · BETA mobilité (client sortant
  uniquement) · GAMMA calcul distribué · CLOUD stockage/auth/apps/coordination,
  **aucune IA sur IONOS, aucun modèle externe de substitution**.

## 5. Ordre de mission NET-02 (préparation, à valider)

1. Réconcilier la divergence de version (prod rc4 vs référence develop 8cce291)
   sur recette isolée 3250 — sans toucher à la prod.
2. Qualifier le transport Mother Link **LAN** (8767/8766) avec Beta online :
   mTLS, digests, slot unique, crash/reprise, pare-feu nft.
3. Qualifier le transport **cloud** (gateway CLOUD_DNS_PROVIDER → mother-core) sur app de
   recette Coolify (jamais l'app ID 8), test SSE authentifié, pont IA IONOS↔Alpha.
4. Corriger le crash-loop boot de mother-link (réservation DHCP Alpha / IP stable).
5. Corriger l'incohérence SAN/URL du catalogue node-002 (SAN Tailscale vs URL LAN).
6. Poser l'auth applicative sur 8765 (lan-token/obsidian-token) ou restreindre par
   pare-feu — après matrice validée (PLAN-DURCISSEMENT-RESEAU.md).
7. Activer la synchro du coffre (rclone bisync, Drive read-only autorité) en recette.
8. Clôturer par recette physique L5 (boot, reboot, coupure réseau, cert invalide).

Détails et critères : MISSIONS-NETWORK.md (NET-02), PLAN-QUALIFICATION-NET-02.md
(14 scénarios Q1–Q14) + PLAN-CONSOLIDATION-SYSTEME.md.

## 6. Addendum 01 — compléments (2026-12-04, lecture seule)

- **Alignement 01 (identités)** : recensement des références alpha/beta/gamma/
  cloud effectué (AGENTS.md, docs/, code super-ia, machines.json,
  `~/.config/mother-link/`, `tailscale status`, installateurs mother-pop-os).
  Table de correspondance unique : §1 ci-dessus. Contradictions inventoriées :
  INVENTAIRE-CONTRADICTIONS.md (C-01…C-15, dont machines.json en 192.168.1.x
  obsolète et l'inversion historique Tailscale corrigée par PR #31).
- **Alignement 03 (réseau)** : mesure ponctuelle complémentaire (repos, superia
  actif) : ping box 20× → 0 % perte, moy 1,08 ms ; signal −78 dBm ; retries cumulés
  24 788 (montée continue ~24/s) ; débit négocié 144 Mb/s. Sous charge (flood
  100×, NET-01B) : 0 % perte mais latence ×10 (moy 10,4 ms, max 96 ms) →
  **anomalie radio/bufferbloat**, origine exacte à déterminer (canal 5520 MHz).
  enp6s0 = NO-CARRIER (switch non branché) → comparaison Wi-Fi/Ethernet à refaire
  après branchement (Q10). `accept-dns=false` conservé ; pont IA IONOS↔Alpha
  (tailscale0:443 Serve) préservé.
- **Alignement 04 (sécurité)** : nftables `inet mother_link` confirmé actif (ne
  pas assimiler UFW inactif à l'absence de pare-feu). Mosquitto (1883) et CUPS
  (631) loopback : conservés, non arrêtés. **Port 34901** : loopback, propriétaire
  non attribuable sans root — hypothèse : port éphémère system76-power (PID 1424)
  ou pop-transition (PID 5853) ; à confirmer via `sudo ss -tlnp | grep 34901`.
  Non arrêté (règle inconnus). Politique commune : AUDIT-SECURITE-LAN.md +
  PLAN-DURCISSEMENT-RESEAU.md (préparé, non activé).
- **Alignement 05 (configurations)** : séparation en 8 catégories proposée dans
  PLAN-CONSOLIDATION-SYSTEME.md (C6) : conf commune / identité privée /
  capacités matérielles / préférences / transports / secrets / état runtime /
  historique. Aucun moteur dupliqué.
- **Alignement 06 (coffre)** : fonctions existantes étudiées (rclone `gdrive`,
  manifests SHA256, preserve-both, `azoth-vault.service` en échec « mount not
  ready », restic cloud préparé non exécuté) avant tout nouveau moteur ;
  cible = coffre maître cloud (`mother-vault`) + copies locales + conflits/
  versions/hors-ligne/sauvegardes indépendantes (PLAN-CONSOLIDATION C7).
- **Alignement 07 (profils)** : ALPHA/BETA/GAMMA/CLOUD documentés
  (PLAN-CONSOLIDATION-SYSTEME.md §2). Aucune IA sur IONOS ; aucun modèle externe
  de substitution.
- **Plan de qualification** : PLAN-QUALIFICATION-NET-02.md (Q1–Q14, rollback à
  chaque étape, blocages connus listés).
