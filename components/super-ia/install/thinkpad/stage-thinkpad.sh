#!/usr/bin/env bash
# Stage un paquet Mother ThinkPad SANS dépendance au dépôt Git.
# Produit : mother-thinkpad-stage.tar.gz (layout /opt/mother-thinkpad/{bin,lib,etc,share})
# Usage : bash components/super-ia/install/thinkpad/stage-thinkpad.sh [sortie.tar.gz]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SUPERIA="$(cd "$HERE/../.." && pwd)"
OUT="${1:-$SUPERIA/distributions/mother-thinkpad-stage.tar.gz}"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

mkdir -p "$STAGE/opt/mother-thinkpad/bin" "$STAGE/opt/mother-thinkpad/lib" \
         "$STAGE/opt/mother-thinkpad/etc" "$STAGE/opt/mother-thinkpad/share/applications" \
         "$STAGE/opt/mother-thinkpad/var/lib/mother"

# Core compilé (jamais les artefacts de build eux-mêmes)
cp -r "$SUPERIA/dist" "$STAGE/opt/mother-thinkpad/lib/dist"
rm -rf "$STAGE/opt/mother-thinkpad/lib/dist/artifacts" "$STAGE/opt/mother-thinkpad/lib/distributions" 2>/dev/null || true
# Desktop buildé (Vite)
mkdir -p "$STAGE/opt/mother-thinkpad/lib/apps/mother-desktop"
cp -r "$SUPERIA/apps/mother-desktop/dist" "$STAGE/opt/mother-thinkpad/lib/apps/mother-desktop/dist"
# Sonic Studio autonome (V4) — moteur Strudel buildé, servi sur /sonic
if [ -d "$SUPERIA/integrations/sonic-repl/dist" ]; then
  mkdir -p "$STAGE/opt/mother-thinkpad/lib/integrations/sonic-repl"
  cp -r "$SUPERIA/integrations/sonic-repl/dist" "$STAGE/opt/mother-thinkpad/lib/integrations/sonic-repl/dist"
fi
# Entrées utiles hors dépôt
cp "$SUPERIA/scripts/mother-installer.mjs" "$SUPERIA/scripts/mother-first-run.mjs" "$STAGE/opt/mother-thinkpad/bin/" 2>/dev/null || true
chmod 0755 "$STAGE/opt/mother-thinkpad/bin/"* 2>/dev/null || true
cp "$SUPERIA/install/mother-os.manifest.json" "$STAGE/opt/mother-thinkpad/etc/"
cp "$HERE/mother-thinkpad.service" "$STAGE/opt/mother-thinkpad/etc/"
cp "$HERE/mother-thinkpad.desktop" "$STAGE/opt/mother-thinkpad/share/applications/"

mkdir -p "$(dirname "$OUT")"
tar -czf "$OUT" -C "$STAGE" opt
echo "Paquet staging : $OUT ($(du -h "$OUT" | cut -f1))"
echo "Layout : /opt/mother-thinkpad/{bin,lib,etc,share,var/lib/mother}"
