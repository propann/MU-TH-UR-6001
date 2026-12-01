# THINKPAD — diagnostics et anomalies

Date : 2026-11-30. Branche `workstation/thinkpad-v2`. Toutes les commandes ci-dessous sont exécutables telles quelles sur le ThinkPad.

## Commandes de maintenance (quotidiennes)

```bash
# Santé instance live (niveau user)
curl -s http://127.0.0.1:3230/healthz
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3230/desktop
curl -s http://127.0.0.1:3230/api/modules | python3 -c "import json,sys;[print(m['id'],m['state']) for m in json.load(sys.stdin)['modules']]"

# Coffres montés + index
curl -s http://127.0.0.1:3230/api/vaults | python3 -m json.tool
curl -s -X POST http://127.0.0.1:3230/api/vaults/vault-61ae6cd3639e/scan   # rescan incrémental (lent sur FUSE froid)

# Watch
curl -s http://127.0.0.1:3230/api/watch/status
curl -s http://127.0.0.1:3230/api/watch/feeds | head -c 400

# Modèles
curl -s http://127.0.0.1:3230/api/chat/models            # locaux (Ollama 11434)
curl -s http://192.168.2.132:8765/ia/api/chat/models     # distants (15)
curl -s http://192.168.2.132:8765/ia/api/ai/nodes        # nœuds + transports

# Connect
curl -s http://127.0.0.1:3230/api/connect/status         # identité + machines
curl -s http://127.0.0.1:3230/api/connect/machines

# Quant (lecture seule)
curl -s http://192.168.2.132:8765/ia/api/trading/status | python3 -c "import json,sys;d=json.load(sys.stdin)['data'];print(d['dry_run'], d['open_trades'], d['bot_state'])"

# Processus / ressources
ps aux | grep '[m]other-thinkpad/lib/dist/index.js'
ss -tlnp | grep -E '3230|11434'
tail -20 ~/.mother-thinkpad/server.log

# Relancer l'instance installée (utilisateur) :
~/.local/bin/mother-thinkpad-start.sh        # no-op si 3230 déjà pris
# Mise à jour : re-générer le tar.gz (stage-thinkpad.sh), réextraire dans ~/.local/mother-thinkpad, relancer

# Montage RO du coffre
mount | grep SuperIA-Vault-RO
fusermount -u /home/azoth/SuperIA-Vault-RO   # démonter (si besoin)
```

## Installation permanente (opérateur, sudo ponctuel)

```bash
# 0. Générer le paquet SANS le dépôt Git (build déjà fait dans le checkout) :
bash components/super-ia/install/thinkpad/stage-thinkpad.sh /tmp/mother-thinkpad-stage.tar.gz
# 1. Sur le ThinkPad, une seule commande sudo :
sudo bash components/super-ia/install/thinkpad/install-thinkpad.sh /tmp/mother-thinkpad-stage.tar.gz
# 2. Raccourci menu (sans sudo) :
install -Dm644 components/super-ia/install/thinkpad/mother-thinkpad.desktop ~/.local/share/applications/mother-thinkpad.desktop
# Vérifications : curl http://127.0.0.1:3230/healthz ; systemctl status mother-thinkpad.service
# Mise à jour : re-générer le tar.gz, sudo install-thinkpad.sh (var/ conservé). Rollback : stop + mv /opt/mother-thinkpad /opt/mother-thinkpad.old
```

Paquet staging **testé hors dépôt** : extrait dans `/home/azoth/mother-stage-test`, lancé depuis `/tmp` sur le port 3231 → healthz OK, /desktop 200. Indépendance Git prouvée.

## Anomalies constatées

| # | Anomalie | Gravité | Statut / correction |
|---|---|---|---|
| A1 | RAG du chat exige `AZOTH_VAULT_PATH` (chemin historique Obsidian) ; sans lui → « Coffre Obsidian non configuré » et aucune source documentaire | moyenne | **corrigé localement** : instance relancée avec `AZOTH_VAULT_PATH=/home/azoth/SuperIA-Vault-RO`. Proposition agent principal : repli automatique sur le coffre monté par défaut (`/api/vaults`) quand `AZOTH_VAULT_PATH` est vide |
| A2 | Budget documentaire RAG (5000 ms) dépassé sur FUSE froid → « Budget documentaire dépassé », le modèle indique honnêtement ne pas avoir consulté le coffre (bonne gestion d'erreur) | moyenne | documenté ; proposition : servir les extraits depuis l'index `vault-manager` (déjà scanné, 685 fichiers) au lieu de relire les fichiers via FUSE, ou cache de contenu local |
| A3 | Recherche `/api/docs/search` : rapide cache chaud (~s), lente cache froid (jusqu'à ~90 s+ mesuré) | faible | cache rclone VFS (1G) + rescan périodique ; proposition : index de contenu local pour la recherche plein texte |
| A4 | Test `V18B distributions` en échec : binaire `mother-link` absent (Go non installé sur le ThinkPad) | faible | limitation d'environnement ; à rejouer avec Go (`sudo apt install golang-go` puis `node scripts/build-distributions.mjs`) |
| A5 | Espace « Sonic Studio » du Desktop encore `planned` (moteur V4 autonome présent dans `integrations/sonic-repl`, non câblé) | moyenne | voir THINKPAD-COMPATIBILITY.md §Sonic — liste de corrections pour l'agent principal |
| A6 | Routage distant des modèles (node-002) côté ThinkPad non actif : cibles `SUPERIA_MOTHER_LINK_TARGETS` (mTLS, certs) non configurées, en attente d'appairage | info | normal à ce stade ; appairage préparé (invitation créée) |
| A7 | `sudo` interactif indisponible pour l'agent | info | commandes sudo exactes fournies (install-thinkpad.sh) ; aucun mot de passe demandé/stocké. En attendant : install utilisateur permanente `~/.local/mother-thinkpad` + autostart `~/.config/autostart/mother-thinkpad.desktop` |
| A8 | `/usr/bin/node` = v20 (sans `node:sqlite`) → le service échouait avec `ERR_UNKNOWN_BUILTIN_MODULE` | **corrigé** | unité/install résolvent le binaire node effectif (nvm v22.23.2) ; lanceur `~/.local/bin/mother-thinkpad-start.sh` aussi |
| A9 | **Scan lancé pendant que le FUSE était démonté → index vidé** (répertoire vide = tout « removed »), contraire à la garantie « index jamais vidé » | **corrigé sur `workstation/thinkpad-v2`** | garde-fou dans `vault-manager.scan()` (balayage vide + index non vide → 503, index conservé) + `isAvailable` exige un readdir réel + test de régression → 354/354 PASS. Proposition agent principal : reprendre ce patch |
| A10 | 843 vs 685 : 134 fichiers sous répertoires dot exclus du parcours + ~24 lstat FUSE échoués au scan à froid (`.md.docx`…) | documenté | rescan à chaud pour les récupérer ; voir THINKPAD-LIVE-STATUS §Memory |
| A11 | 8766 sur .132 = nginx/FreqUI (console Quant RO), PAS mTLS mother-link | documenté | appairage node-002 par empreintes hors bande → THINKPAD-PAIRING-NODE002.md |

## Détection des modifications externes / résistance rclone

- Le scan `vault-manager.scan()` est **incrémental** et refuse (503) si le montage est indisponible en **préservant l'index** (jamais de vidage massif).
- `GET /api/vaults` remonte `available` (stat réel du montage FUSE) : un FUSE mort marque le coffre indisponible sans perdre l'index.
- rclone RO monté avec `--poll-interval 30s --dir-cache-time 30s --vfs-cache-mode full` : les changements Drive sont détectés au prochain scan.
- Test d'interruption : démonter/remonter le FUSE puis rescan → `modified`/`removed` détectés (test unitaire `vault-fuse.test.mjs` PASS).
