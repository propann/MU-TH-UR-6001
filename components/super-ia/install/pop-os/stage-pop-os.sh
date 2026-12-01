#!/usr/bin/env bash
# Stage un paquet Mother PC fixe Pop!_OS SANS dépendance au dépôt Git.
# Produit : mother-pop-os-stage.tar.gz (layout /opt/mother-pop-os/{bin,lib,etc,share})
# Usage : bash components/super-ia/install/pop-os/stage-pop-os.sh [sortie.tar.gz]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SUPERIA="$(cd "$HERE/../.." && pwd)"
OUT="${1:-$SUPERIA/distributions/mother-pop-os-stage.tar.gz}"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

mkdir -p "$STAGE/opt/mother-pop-os/bin" "$STAGE/opt/mother-pop-os/lib" \
         "$STAGE/opt/mother-pop-os/etc" "$STAGE/opt/mother-pop-os/share/applications" \
         "$STAGE/opt/mother-pop-os/var/lib/mother"

# Core compilé (jamais les artefacts de build eux-mêmes)
cp -r "$SUPERIA/dist" "$STAGE/opt/mother-pop-os/lib/dist"
rm -rf "$STAGE/opt/mother-pop-os/lib/dist/artifacts" "$STAGE/opt/mother-pop-os/lib/distributions" 2>/dev/null || true
# Dépendances natives de production (sharp, libraw-wasm) — installées proprement dans lib/
# pour que raw-develop reste disponible hors dépôt Git.
cp "$SUPERIA/package.json" "$SUPERIA/package-lock.json" "$STAGE/opt/mother-pop-os/lib/"
(cd "$STAGE/opt/mother-pop-os/lib" && npm install --omit=dev --no-audit --no-fund --loglevel=error)
# Desktop buildé (Vite)
mkdir -p "$STAGE/opt/mother-pop-os/lib/apps/mother-desktop"
cp -r "$SUPERIA/apps/mother-desktop/dist" "$STAGE/opt/mother-pop-os/lib/apps/mother-desktop/dist"
# Sonic Studio autonome (V4) — moteur Strudel buildé, servi sur /sonic
if [ -d "$SUPERIA/integrations/sonic-repl/dist" ]; then
  mkdir -p "$STAGE/opt/mother-pop-os/lib/integrations/sonic-repl"
  cp -r "$SUPERIA/integrations/sonic-repl/dist" "$STAGE/opt/mother-pop-os/lib/integrations/sonic-repl/dist"
fi
# Entrées utiles hors dépôt
cp "$SUPERIA/scripts/mother-installer.mjs" "$SUPERIA/scripts/mother-first-run.mjs" "$STAGE/opt/mother-pop-os/bin/" 2>/dev/null || true
# worker de synthèse vocale locale (Piper) — requis par /api/speech dans le paquet
mkdir -p "$STAGE/opt/mother-pop-os/lib/scripts"
cp "$SUPERIA/scripts/piper-worker.py" "$STAGE/opt/mother-pop-os/lib/scripts/" 2>/dev/null || true
# ExifTool (si installé en utilisateur sur la machine de build) : embarqué pour lecture métadonnées RAW
EXIFTOOL_SRC="${EXIFTOOL_SRC:-$HOME/.local/share/mother-pop-os/opt/exiftool}"
if [ -x "$EXIFTOOL_SRC/exiftool" ]; then
  mkdir -p "$STAGE/opt/mother-pop-os/opt/exiftool"
  cp -r "$EXIFTOOL_SRC/." "$STAGE/opt/mother-pop-os/opt/exiftool/"
  ln -sf ../opt/exiftool/exiftool "$STAGE/opt/mother-pop-os/bin/exiftool"
fi
chmod 0755 "$STAGE/opt/mother-pop-os/bin/"* 2>/dev/null || true
cp "$SUPERIA/install/mother-os.manifest.json" "$STAGE/opt/mother-pop-os/etc/"
cp "$HERE/mother-pop-os.desktop" "$STAGE/opt/mother-pop-os/share/applications/"

mkdir -p "$(dirname "$OUT")"
tar -czf "$OUT" -C "$STAGE" opt
echo "Paquet staging : $OUT ($(du -h "$OUT" | cut -f1))"
echo "Layout : /opt/mother-pop-os/{bin,lib,etc,share,var/lib/mother}"
