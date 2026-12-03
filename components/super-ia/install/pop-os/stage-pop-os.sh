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
# RELEASE-ENGINEERING-01 : les 4 modules servis par Core sont OBLIGATOIRES.
# Le staging échoue bruyamment si un dist manque (plus de paquet incomplet silencieux).
# Exécutez d'abord : node components/super-ia/scripts/build-local-all.mjs
DESKTOP_DIST="$SUPERIA/apps/mother-desktop/dist"
SONIC_DIST="$SUPERIA/integrations/sonic-repl/dist"
ARCADE_DIST="$(cd "$SUPERIA/../command-arcade" && pwd)/dist"
for f in "$SUPERIA/dist/index.js" "$DESKTOP_DIST/index.html" "$ARCADE_DIST/index.html"; do
  [ -f "$f" ] || { echo "ERREUR stage: build manquant — $f (lancez scripts/build-local-all.mjs)" >&2; exit 1; }
done
[ -f "$SONIC_DIST/sonic-engine.html" ] || [ -f "$SONIC_DIST/index.html" ] || { echo "ERREUR stage: dist Sonic incomplet — $SONIC_DIST (lancez scripts/build-local-all.mjs)" >&2; exit 1; }
# Desktop buildé (Vite)
mkdir -p "$STAGE/opt/mother-pop-os/lib/apps/mother-desktop"
cp -r "$DESKTOP_DIST" "$STAGE/opt/mother-pop-os/lib/apps/mother-desktop/dist"
# Sonic Studio autonome (V4) — moteur Strudel buildé, servi sur /sonic
mkdir -p "$STAGE/opt/mother-pop-os/lib/integrations/sonic-repl"
cp -r "$SONIC_DIST" "$STAGE/opt/mother-pop-os/lib/integrations/sonic-repl/dist"
# Command Arcade — servi sur /arcade depuis <app>/command-arcade/dist (résolu par Core hors lib/)
mkdir -p "$STAGE/opt/mother-pop-os/command-arcade"
cp -r "$ARCADE_DIST" "$STAGE/opt/mother-pop-os/command-arcade/dist"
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
cp "$SUPERIA/install/mother-capabilities.manifest.json" "$STAGE/opt/mother-pop-os/etc/"
# NOSTROMO-05B LOT 2 : manifeste de version stampillé au build (SHA réel, reproductible depuis la branche)
GIT_SHA="$(git -C "$SUPERIA" rev-parse HEAD 2>/dev/null || echo unknown)"
GIT_BRANCH="$(git -C "$SUPERIA" rev-parse --abbrev-ref HEAD 2>/dev/null || echo unknown)"
cat > "$STAGE/opt/mother-pop-os/etc/VERSION.json" <<JSON
{
  "schemaVersion": 1,
  "name": "mother-os",
  "version": "2.0.0",
  "gitSha": "$GIT_SHA",
  "gitBranch": "$GIT_BRANCH",
  "builtAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "node": "$(node --version 2>/dev/null || echo unknown)"
}
JSON
cp "$HERE/mother-pop-os.desktop" "$STAGE/opt/mother-pop-os/share/applications/"

mkdir -p "$(dirname "$OUT")"
tar -czf "$OUT" -C "$STAGE" opt

# Vérification post-stage : les 4 modules doivent être présents dans le paquet
for f in "$STAGE/opt/mother-pop-os/lib/dist/index.js" \
         "$STAGE/opt/mother-pop-os/lib/apps/mother-desktop/dist/index.html" \
         "$STAGE/opt/mother-pop-os/lib/integrations/sonic-repl/dist/index.html" \
         "$STAGE/opt/mother-pop-os/command-arcade/dist/index.html"; do
  [ -f "$f" ] || { echo "ERREUR stage: paquet incomplet — $f absent" >&2; exit 1; }
done
echo "Paquet staging : $OUT ($(du -h "$OUT" | cut -f1))"
echo "Layout : /opt/mother-pop-os/{bin,lib,command-arcade,etc,share,var/lib/mother}"
echo "Modules embarqués : Core, Desktop, Sonic Studio, Command Arcade (vérifiés)"
