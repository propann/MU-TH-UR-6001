# Install ThinkPad — Mother OS V2 (workstation autonome)

Installation permanente et **indépendante du dépôt Git** sur le ThinkPad Pop!_OS.

## Fichiers

- `stage-thinkpad.sh` — build le paquet `mother-thinkpad-stage.tar.gz` (Core compilé + Desktop Vite + unité + .desktop), sans Git.
- `install-thinkpad.sh` — **commandes sudo exactes pour l'opérateur** : pose dans `/opt/mother-thinkpad/{bin,lib,etc,share,var}`, service `mother-thinkpad.service` (loopback **3230**, données `var/` jamais écrasées), vérifications. Ne touche pas aux ports 3210/8765/3220/11434. Rollback documenté.
- `mother-thinkpad.service` — unité systemd durcie (NoNewPrivileges, PrivateTmp, ProtectSystem=strict, UMask=0077).
- `mother-thinkpad.desktop` — raccourci menu (niveau utilisateur, sans sudo).

## Utilisation

```bash
# 1. Générer le paquet (dans un checkout, build déjà fait : npm run build x2)
bash components/super-ia/install/thinkpad/stage-thinkpad.sh /tmp/mother-thinkpad-stage.tar.gz
# 2. Copier le tar.gz sur le ThinkPad, puis UNE commande sudo :
sudo bash install-thinkpad.sh /tmp/mother-thinkpad-stage.tar.gz
# 3. Raccourci (sans sudo) :
install -Dm644 mother-thinkpad.desktop ~/.local/share/applications/mother-thinkpad.desktop
# 4. Ouvrir http://127.0.0.1:3230/desktop
```

Testé : paquet extrait hors dépôt, lancé depuis `/tmp` (port 3231) → `/healthz` OK, `/desktop` 200 (voir rapports/THINKPAD-LIVE-QUALIFICATION.md).

Agent `mother-link` (Mother Connect) : binaire Go requis — soit `sudo apt install golang-go` puis `node scripts/build-distributions.mjs`, soit paquet précompilé depuis la CI/poste principal. Non requis pour le cockpit local.
