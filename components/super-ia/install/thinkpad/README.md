# Install ThinkPad — Mother OS V2 (workstation autonome)

Installation permanente et **indépendante du dépôt Git** sur le ThinkPad Pop!_OS.

## Fichiers

- `stage-thinkpad.sh` — build le paquet `mother-thinkpad-stage.tar.gz` (Core compilé + Desktop Vite + unité + .desktop), sans Git.
- `install-thinkpad.sh` — **mode SYSTEM (sudo ponctuel, une fois)** : pose dans `/opt/mother-thinkpad/{bin,lib,etc,share,var}`, service `mother-thinkpad.service` (loopback **3230**, données `var/` jamais écrasées), vérifications. Ne touche pas aux ports 3210/8765/3220/11434. Rollback documenté.
- `install-user.sh` — **mode UTILISATEUR (aucun sudo)** : pose dans `~/.local/share/mother-thinkpad`, lanceurs `~/.local/bin/mother-start.sh` / `mother-stop.sh`, autostart `~/.config/autostart/mother-user.desktop`, raccourci menu. Node ≥ 22.5 détecté (`node:sqlite`), port vérifié libre, réinstallation idempotente avec sauvegarde `*.bak-*` et données `var/` préservées, `--uninstall [--purge]`. Testé en bac à sable (HOME isolé, port 3240) : install → healthz OK → desktop 200 → sonic 200 → réinstall (backup + marqueur préservé) → uninstall (données conservées).
- `mother-thinkpad.service` — unité systemd durcie (NoNewPrivileges, PrivateTmp, ProtectSystem=strict, UMask=0077).
- `mother-thinkpad.desktop` — raccourci menu (niveau utilisateur, sans sudo).

## Utilisation

```bash
# 1. Générer le paquet (dans un checkout, build déjà fait : npm run build x2)
bash components/super-ia/install/thinkpad/stage-thinkpad.sh /tmp/mother-thinkpad-stage.tar.gz
# 2. Copier le tar.gz sur le ThinkPad, puis AU CHOIX :
#    Mode SYSTEM (service persistant) :
sudo bash install-thinkpad.sh /tmp/mother-thinkpad-stage.tar.gz
install -Dm644 mother-thinkpad.desktop ~/.local/share/applications/mother-thinkpad.desktop
#    Mode UTILISATEUR (aucun sudo, autostart session) :
bash install-user.sh /tmp/mother-thinkpad-stage.tar.gz --port 3230
# 3. Ouvrir http://127.0.0.1:3230/desktop
```

Testé : paquet extrait hors dépôt, lancé depuis `/tmp` (port 3231) → `/healthz` OK, `/desktop` 200 (voir rapports/THINKPAD-LIVE-QUALIFICATION.md).

Agent `mother-link` (Mother Connect) : binaire Go requis — soit `sudo apt install golang-go` puis `node scripts/build-distributions.mjs`, soit paquet précompilé depuis la CI/poste principal. Non requis pour le cockpit local.
