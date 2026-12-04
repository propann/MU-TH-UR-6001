#!/usr/bin/env bash
# Installation UTILISATEUR de Mother OS V2 sur le PC fixe Pop!_OS — AUCUN sudo requis.
# Pose dans ~/.local/share/mother-pop-os, lanceurs ~/.local/bin/mother-*.sh,
# autostart ~/.config/autostart/mother-pop-os-user.desktop, raccourci menu applications.
# Données (var/) jamais écrasées ; install idempotente avec sauvegarde préalable.
#
# Usage :
#   bash install-pop-os-user.sh <mother-pop-os-stage.tar.gz> [--port 3230]
#   bash install-pop-os-user.sh --uninstall [--purge]   # conserve var/ sauf --purge
set -euo pipefail

STAGE_TGZ=""
PORT="3230"
UNINSTALL=0
PURGE=0
shift_next=0
for a in "$@"; do
  case "$a" in
    --port) shift_next=1 ;;
    --uninstall) UNINSTALL=1 ;;
    --purge) PURGE=1 ;;
    *) if [ "$shift_next" = "1" ]; then PORT="$a"; shift_next=0; elif [ -z "$STAGE_TGZ" ]; then STAGE_TGZ="$a"; fi ;;
  esac
done

APP="$HOME/.local/share/mother-pop-os"
VAR="$APP/var/lib/mother"
BIN="$HOME/.local/bin"
AUTOSTART="$HOME/.config/autostart"
APPS="$HOME/.local/share/applications"

node_ok() {
  local n; n="$(command -v node || true)"
  [ -x "$n" ] || return 1
  "$n" -e 'const [maj,min]=process.versions.node.split(".").map(Number);process.exit(maj>22||(maj===22&&min>=5)?0:1)' 2>/dev/null || \
  "$n" -e 'require("node:sqlite");process.exit(0)' 2>/dev/null
}

if [ "$UNINSTALL" = "1" ]; then
  echo "== Désinstallation utilisateur de Mother (PC fixe) =="
  rm -f "$AUTOSTART/mother-pop-os-user.desktop" "$APPS/mother-pop-os.desktop" "$BIN/mother-start.sh" "$BIN/mother-stop.sh"
  if [ "$PURGE" = "1" ]; then
    rm -rf "$APP"
    echo "Purge complète (données var/ supprimées avec --purge)."
  else
    if [ -d "$APP" ]; then
      mv "$APP" "$APP.removed-$(date +%s)" 2>/dev/null || rm -rf "$APP"
      echo "Application retirée. Données conservées dans ${APP}.removed-*"
    fi
  fi
  echo "Terminé. Aucun service systemd n'est touché (mode utilisateur)."
  exit 0
fi

[ -n "$STAGE_TGZ" ] && [ -f "$STAGE_TGZ" ] || { echo "usage: bash install-pop-os-user.sh <mother-pop-os-stage.tar.gz> [--port 3230]" >&2; exit 1; }
[ "$(id -u)" -ne 0 ] || { echo "Ce script est SANS sudo : ne l'exécutez pas en root." >&2; exit 1; }
node_ok || { echo "Node >= 22.5 requis (node:sqlite). Installez Node 22+ puis relancez." >&2; exit 1; }
NODE_BIN="$(command -v node)"
echo "Node retenu : $NODE_BIN ($("$NODE_BIN" --version))"

if ss -tln 2>/dev/null | grep -q ":$PORT "; then echo "Port $PORT déjà occupé — aucune action." >&2; exit 1; fi

mkdir -p "$BIN" "$AUTOSTART" "$APPS" "$VAR"

# Sauvegarde de l'installation précédente (var/ préservé tel quel)
if [ -d "$APP/lib" ]; then
  cp -r "$APP" "$APP.bak-$(date +%s)" 2>/dev/null || true
fi

# Extraction
EXTRACT="$(mktemp -d)"
trap 'rm -rf "$EXTRACT"' EXIT
tar -xzf "$STAGE_TGZ" -C "$EXTRACT"
SRC="$EXTRACT/opt/mother-pop-os"
# RELEASE-ENGINEERING-01 : vérification du paquet AVANT toute modification de l'installation
# (évite une mise à jour qui laisserait Desktop/Sonic/Arcade sans dist).
for f in "$SRC/lib/dist/index.js" \
         "$SRC/lib/apps/mother-desktop/dist/index.html" \
         "$SRC/lib/integrations/sonic-repl/dist/index.html" \
         "$SRC/command-arcade/dist/index.html"; do
  [ -f "$f" ] || { echo "ERREUR: paquet incomplet — $f absent. Installation annulée, rien n'a été modifié." >&2; exit 1; }
done
mkdir -p "$APP"
cp -r "$SRC/bin" "$SRC/lib" "$SRC/etc" "$APP/" 2>/dev/null || true
[ -d "$SRC/command-arcade" ] && cp -r "$SRC/command-arcade" "$APP/" 2>/dev/null || true
[ -d "$SRC/share/applications" ] && mkdir -p "$APP/share/applications" && cp "$SRC/share/applications/"* "$APP/share/applications/" 2>/dev/null || true
chmod 0755 "$APP/bin/"* 2>/dev/null || true

# Lanceurs (résolution du binaire node effectif à chaque démarrage)
# INTEGRATION-FINAL-01 : conserve le catalogue Mother Link custom (SUPERIA_MOTHER_LINK_TARGETS)
# présent dans l'ancien lanceur — la mise à jour officielle ne doit pas perdre l'appairage.
LINK_TARGETS=""
if [ -f "$BIN/mother-start.sh" ]; then
  # forme directe: SUPERIA_MOTHER_LINK_TARGETS='[...]' dans l'ancien env
  LINK_TARGETS="$(grep -oE "SUPERIA_MOTHER_LINK_TARGETS='[^']*'" "$BIN/mother-start.sh" | head -1 | sed "s/SUPERIA_MOTHER_LINK_TARGETS='//; s/'$//")"
  # forme variable (lanceur généré >= INTEGRATION-FINAL-01): LINK_TARGETS_INSTALL='[...]'
  if [ -z "$LINK_TARGETS" ]; then
    LINK_TARGETS="$(grep -oE "^LINK_TARGETS_INSTALL='[^']*'" "$BIN/mother-start.sh" | head -1 | sed "s/^LINK_TARGETS_INSTALL='//; s/'$//")"
  fi
  LINK_TARGETS="${LINK_TARGETS//\\\"/\"}"   # unescape éventuel des guillemets JSON
fi
# CREATIVE RELEASE 03 : conserve la banque Azothwave (SUPERIA_SONIC_LAB_DIR) présente dans
# l'ancien lanceur — la mise à jour officielle ne doit pas perdre la configuration samples.
SONIC_LAB_DIR=""
if [ -f "$BIN/mother-start.sh" ]; then
  # forme directe: SUPERIA_SONIC_LAB_DIR='...' dans l'ancien env
  SONIC_LAB_DIR="$(grep -oE "SUPERIA_SONIC_LAB_DIR='[^']*'" "$BIN/mother-start.sh" | head -1 | sed "s/SUPERIA_SONIC_LAB_DIR='//; s/'$//")"
  # forme variable (lanceur généré): SONIC_LAB_DIR_INSTALL='...'
  if [ -z "$SONIC_LAB_DIR" ]; then
    SONIC_LAB_DIR="$(grep -oE "^SONIC_LAB_DIR_INSTALL='[^']*'" "$BIN/mother-start.sh" | head -1 | sed "s/^SONIC_LAB_DIR_INSTALL='//; s/'$//")"
  fi
fi
cat > "$BIN/mother-start.sh" <<EOF
#!/usr/bin/env bash
# Lance Mother en mode utilisateur (aucun sudo). Ne démarre que si le port est libre.
set -euo pipefail
LINK_TARGETS_INSTALL='$LINK_TARGETS'
SONIC_LAB_DIR_INSTALL='$SONIC_LAB_DIR'
APP="$APP"
PORT="$PORT"
NODE_BIN="\$(command -v node || true)"
[ -x "\$NODE_BIN" ] || { echo "node introuvable" >&2; exit 1; }
"\$NODE_BIN" -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=5)?0:1)' || { echo "Node >= 22.5 requis" >&2; exit 1; }
if ss -tln 2>/dev/null | grep -q ":\$PORT "; then echo "Port \$PORT déjà occupé — rien à faire."; exit 0; fi
mkdir -p "\$APP/var/lib/mother"
LINK_ENV=""
[ -n "\$LINK_TARGETS_INSTALL" ] && LINK_ENV="SUPERIA_MOTHER_LINK_TARGETS=\$LINK_TARGETS_INSTALL"
[ -n "\$SONIC_LAB_DIR_INSTALL" ] && LINK_ENV="SUPERIA_SONIC_LAB_DIR=\$SONIC_LAB_DIR_INSTALL \$LINK_ENV"
exec env \$LINK_ENV SUPERIA_HOME="\$APP/var/lib/mother" SUPERIA_DOCS_ROOT="\$APP/var/lib/mother/docs" \
  "\$NODE_BIN" "\$APP/lib/dist/index.js" web serve --host 127.0.0.1 --port "\$PORT"
EOF
cat > "$BIN/mother-stop.sh" <<EOF
#!/usr/bin/env bash
pkill -f "mother-pop-os/lib/dist/index.js web serve.*--port $PORT" 2>/dev/null && echo "Mother arrêté (port $PORT)." || echo "Aucun processus Mother sur le port $PORT."
EOF
chmod 0755 "$BIN/mother-start.sh" "$BIN/mother-stop.sh"

# Autostart (démarrage session, no-op si port pris) + raccourci menu
cat > "$AUTOSTART/mother-pop-os-user.desktop" <<EOF
[Desktop Entry]
Name=Mother OS V2 (PC fixe, utilisateur)
Comment=Démarre Mother en mode utilisateur sur 127.0.0.1:$PORT si le port est libre
Exec=$BIN/mother-start.sh
Type=Application
Terminal=false
X-GNOME-Autostart-enabled=true
EOF
# NOSTROMO-05B LOT 3 : icône Mother CORE installée dans le thème hicolor + raccourci
ICONS_SRC="$SRC/lib/apps/mother-desktop/dist/icons"
if [ -d "$ICONS_SRC" ]; then
  for s in 16 32 48 64 128 256 512; do
    [ -f "$ICONS_SRC/mother-core-$s.png" ] && mkdir -p "$HOME/.local/share/icons/hicolor/${s}x${s}/apps" && cp "$ICONS_SRC/mother-core-$s.png" "$HOME/.local/share/icons/hicolor/${s}x${s}/apps/mother-core.png"
  done
  [ -f "$ICONS_SRC/mother-core.svg" ] && mkdir -p "$HOME/.local/share/icons/hicolor/scalable/apps" && cp "$ICONS_SRC/mother-core.svg" "$HOME/.local/share/icons/hicolor/scalable/apps/mother-core.svg"
  gtk-update-icon-cache "$HOME/.local/share/icons/hicolor" 2>/dev/null || true
fi
cat > "$APPS/mother-pop-os.desktop" <<EOF
[Desktop Entry]
Name=Mother Desktop (PC fixe)
Comment=Cockpit local Mother OS V2 — http://127.0.0.1:$PORT/desktop
Exec=/usr/bin/env sh -c 'xdg-open http://127.0.0.1:$PORT/desktop'
Type=Application
Categories=Utility;Development;
Terminal=false
Icon=mother-core
EOF

# NOSTROMO-05B LOT 2 : manifeste d'installation (version, SHA, rollback)
SHA="$(git -C "$(dirname "$0")" rev-parse HEAD 2>/dev/null || echo unknown)"
if [ -f "$SRC/etc/VERSION.json" ]; then cp "$SRC/etc/VERSION.json" "$APP/etc/VERSION.json" 2>/dev/null || true; fi
[ -f "$SRC/etc/mother-capabilities.manifest.json" ] && cp "$SRC/etc/mother-capabilities.manifest.json" "$APP/etc/" 2>/dev/null || true
cat > "$APP/etc/INSTALLED.json" <<JSON
{ "installedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)", "port": $PORT, "gitSha": "$SHA", "rollback": "restore latest $APP.bak-*", "package": "mother-pop-os-stage.tar.gz" }
JSON

# Vérification post-installation : les 4 modules servis par Core doivent exister sur disque
for f in "$APP/lib/dist/index.js" \
         "$APP/lib/apps/mother-desktop/dist/index.html" \
         "$APP/lib/integrations/sonic-repl/dist/index.html" \
         "$APP/command-arcade/dist/index.html"; do
  [ -f "$f" ] || { echo "ERREUR post-install: $f absent — restaurez $APP.bak-* (rollback)." >&2; exit 1; }
done
echo "== Installation utilisateur terminée =="
echo "Modules vérifiés : Core, Desktop, Sonic Studio, Command Arcade"
echo "App : $APP   Données : $VAR (conservées entre mises à jour)"
echo "Manifeste : $APP/etc/INSTALLED.json + VERSION.json + mother-capabilities.manifest.json"
echo "Rollback : restaurer le plus récent $APP.bak-* (données var/ inchangées)"
echo "Lanceur : $BIN/mother-start.sh   Arrêt : $BIN/mother-stop.sh"
echo "Autostart : $AUTOSTART/mother-pop-os-user.desktop   Menu : $APPS/mother-pop-os.desktop"
echo "Démarrage : $BIN/mother-start.sh  puis  http://127.0.0.1:$PORT/desktop"
echo "Désinstallation (données conservées) : bash install-pop-os-user.sh --uninstall"
