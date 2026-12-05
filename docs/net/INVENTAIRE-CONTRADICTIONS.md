# INVENTAIRE DES CONTRADICTIONS DOCUMENTAIRES — NET-01B Addendum 01 (2026-12-04)

Faits démontrés (mesure ou source citée) vs formulations documentaires. Aucune
correction appliquée (mission = constat + table unique, pas de changement
immédiat d'hostnames/certs).

## 1. Identités (Alignement 01)

| # | Contradiction | Fait mesuré | Source doc | Statut |
|---|---|---|---|---|
| C-01 | Inversion des noms Tailscale alpha/beta | `tailscale ip` = TS_ALPHA = `mother-alpha` = ce poste (pop-os) | NOSTROMO-NETWORK.md, corrigée par PR #31 | **résolue**, table unique = AUDIT-SYSTEME-MOTHER.md §1 |
| C-02 | Gamma a possédé BETA_LAN_IP (même IP que Beta) | conflit LAN documenté | ETUDE-PROFONDE-RESEAU.md | à purger côté box (réservations) |
| C-03 | `machines.json` : pi5 OLD_LAN_IP, win11 OLD_LAN_IP | LAN actuel = LAN_SUBNET_IP/24 → adresses **obsolètes** | ~/.superia/machines.json (2026-11-11) | à mettre à jour (non fait) |
| C-04 | Références « alpha/beta/gamma » dans le code super-ia (pipeline.ts, cli.ts, vibe-executor.ts, vault.ts, matrix.ts) | usages génériques du mot (canaux/variables), **pas** des identités machine | grep code | pas de conflit d'identité |

Recensement des références : AGENTS.md (1), docs/ (22, majoritairement les livrables NET-01/01B), config/ (0), scripts/ (0), registre machines (machines.json), Mother Link (`~/.config/mother-link/`: identity, node-002.crt, ts-alpha), Tailscale (`tailscale status`: mother-alpha/beta/cloud/gamma), installateurs (`~/.local/share/mother-pop-os/bin/mother-installer.mjs`, `mother-first-run.mjs`). Table de correspondance unique : AUDIT-SYSTEME-MOTHER.md §1 (physique ↔ crypto ↔ hostname ↔ rôle ↔ capacités).

## 2. Versions (Alignement 02)

| # | Contradiction | Fait | Source |
|---|---|---|---|
| C-05 | « prod 3230 sert 8cce291d » (doc -vibe) | **3230 non à l'écoute** localement ; prod = 3210/8765 (PID 11035) | DEPLOY-bbff5ad vs `ss` |
| C-06 | rack.yaml `local-inference state: active` | ollama arrêté, 11434 fermé | config/rack.yaml vs `ss`/systemctl |
| C-07 | même branche `integration/obsidian-local-rc4` à 3 SHA | 299f2d1 (obsidian-test) / 174563b (convergence) / c96f42a (origin) | git |
| C-08 | référence « integration/obsidian-local-rc4 » implicite | référence qualifiée réelle = **develop @ 8cce291** | git + DEPLOY-bbff5ad |
| C-09 | cwd du PID 11035 = clone principal | ExecStart = clone obsidian-test | /proc/11035 vs unit |
| C-10 | « paquet 8cce291 transmis à Beta (actif, direct) » | artefact présent, **aucune commande de transfert tracée** | ~/.local/share/mother-releases/8cce291 + logs |

## 3. Réseau / sécurité (Alignements 03–04)

| # | Contradiction | Fait | Source |
|---|---|---|---|
| C-11 | UFW ENABLED=no = « pas de pare-feu » | nftables `inet mother_link` **actif** (8767 → lo + BETA_LAN_IP) | /etc/ufw/ufw.conf vs ~/mother-link-firewall.nft + service |
| C-12 | `getent ahostsv4 pop-os.local` → 172.17.0.1 (pont Docker) | libnss-myhostname renvoie **toutes** les IPs locales (docker/tailscale inclus) | RESEAU-LOCAL.md vs /etc/hosts + getent |
| C-13 | `entry_authentication: none` sur 8765 | mesuré : `/ia/api/chat/models` 200 **sans identifiant** depuis le LAN | services.yaml vs curl |
| C-14 | `max_loaded_models: 1` lu comme « un seul modèle » | c'est une contrainte de **charge** (OLLAMA_MAX_LOADED_MODELS=1), la sélection reste libre | services.yaml vs ollama.service |
| C-15 | ADR 2026-11-28 « pas de service cloud » | cloud IONOS déployé et vivant | ADR-MOTHER-LINK.md vs AUDIT-CLOUD-IONOS.md → **obsolète**, remplacée par ADR-MOTHER-LINK-V2 |

## 4. Port 34901 (Alignement 04)

Loopback uniquement. Propriétaire non lisible sans root (inode /proc/net/tcp non
attribuable en user). Aucun fichier de config ne mentionne 34901. Hypothèse :
port éphémère d'un service system76 (PowerDaemon PID 1424 / Scheduler 1425,
présents sur le bus système) ou pop-transition (PID 5853). **À confirmer avec
`sudo ss -tlnp | grep 34901` ou `sudo lsof -i :34901`.** Non arrêté (règle :
ne pas arrêter les inconnus).
