#!/usr/bin/env bash
# Installation PERMANENTE de Mother sur le ThinkPad — commandes exactes pour l'opérateur (sudo ponctuel).
# Aucun mot de passe n'est demandé ni stocké par l'agent. Ne touche PAS aux instances 3210 / 8765 / 3220 / 11434.
#
# Prérequis : paquet staging généré SANS le dépôt Git :
#   bash components/super-ia/install/thinkpad/stage-thinkpad.sh /tmp/mother-thinkpad-stage.tar.gz
#   (copier ce tar.gz sur le ThinkPad si build fait ailleurs)
#
# Exécution opérateur :
#   sudo bash install-thinkpad.sh /tmp/mother-thinkpad-stage.tar.gz
set -euo pipefail
STAGE_TGZ="${1:?usage: sudo bash install-thinkpad.sh <mother-thinkpad-stage.tar.gz>}"
TARGET=/opt/mother-thinkpad

[ "$(id -u)" -eq 0 ] || { echo "Ce script doit être exécuté avec sudo (une seule fois)." >&2; exit 1; }

# 0. Sécurité : port 3230 libre ?
if ss -tln | grep -q ':3230 '; then echo "Port 3230 déjà occupé — arrêt." >&2; exit 1; fi

# 1. Extraction vers /opt/mother-thinkpad (données var/ jamais écrasées si déjà présentes)
rm -rf /tmp/mother-thinkpad-extract
mkdir -p /tmp/mother-thinkpad-extract
tar -xzf "$STAGE_TGZ" -C /tmp/mother-thinkpad-extract
mkdir -p "$TARGET/var/lib/mother"
if [ -d "$TARGET/lib" ]; then cp -r "$TARGET/." /tmp/mother-thinkpad-prev-backup 2>/dev/null || true; fi
cp -r /tmp/mother-thinkpad-extract/opt/mother-thinkpad/bin "$TARGET/"
cp -r /tmp/mother-thinkpad-extract/opt/mother-thinkpad/lib "$TARGET/"
cp -r /tmp/mother-thinkpad-extract/opt/mother-thinkpad/etc "$TARGET/"
cp -r /tmp/mother-thinkpad-extract/opt/mother-thinkpad/share "$TARGET/"
chown -R root:root "$TARGET"
chmod 0755 "$TARGET/bin/"* 2>/dev/null || true
chmod 0755 "$TARGET"

# 2. Service systemd durci (loopback 3230, données dans var/)
#    Node >= 22.5 requis (node:sqlite) : on résout le binaire node effectif (nvm, etc.)
NODE_BIN="$(sudo -u "${SUDO_USER:-azoth}" bash -lc 'command -v node' 2>/dev/null || command -v node)"
[ -x "$NODE_BIN" ] || { echo "node introuvable" >&2; exit 1; }
"$NODE_BIN" --version
sed "s|@NODE_BIN@|$NODE_BIN|" "$TARGET/etc/mother-thinkpad.service" > /etc/systemd/system/mother-thinkpad.service
systemctl daemon-reload
systemctl enable --now mother-thinkpad.service

# 3. Raccourci menu (niveau utilisateur — aucune action root requise, exécutée par l'opérateur hors sudo) :
#    install -Dm644 components/super-ia/install/thinkpad/mother-thinkpad.desktop ~/.local/share/applications/mother-thinkpad.desktop

# 4. Vérifications
sleep 3
curl -s http://127.0.0.1:3230/healthz && echo
curl -s -o /dev/null -w "desktop: %{http_code}\n" http://127.0.0.1:3230/desktop
systemctl status mother-thinkpad.service --no-pager | head -6
echo "Mother Desktop : http://127.0.0.1:3230/desktop"

# 5. Mise à jour ultérieure : re-générer le paquet staging, puis :
#    sudo systemctl stop mother-thinkpad.service
#    sudo bash install-thinkpad.sh /tmp/mother-thinkpad-stage.tar.gz   (var/ conservé)
#    sudo systemctl start mother-thinkpad.service
# Rollback : sudo systemctl stop mother-thinkpad.service && sudo mv /opt/mother-thinkpad /opt/mother-thinkpad.old
