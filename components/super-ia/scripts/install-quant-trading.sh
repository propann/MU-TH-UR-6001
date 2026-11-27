#!/usr/bin/env bash
# Install only Quant Trading, never touch other Obsidian plugins or preferences.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
SRC="$ROOT/components/super-ia/integrations/obsidian/quant-trading"
VAULT="${1:-$HOME/GoogleDrive/SuperIA-Vault}"
DST="$VAULT/.obsidian/plugins/quant-trading"
[[ -d "$DST" ]] || { echo "Plugin introuvable : $DST" >&2; exit 1; }
if pgrep -x obsidian >/dev/null || pgrep -x Obsidian >/dev/null; then
  echo "Ferme complètement Obsidian avant l'installation." >&2; exit 1
fi
node --check "$SRC/main.js"
node --test "$ROOT/components/super-ia/tests/quant-trading.test.mjs"
node - "$VAULT" <<'NODE'
const fs=require('fs'),p=process.argv[2]+'/.obsidian/community-plugins.json';
const enabled=JSON.parse(fs.readFileSync(p,'utf8'));
if(!Array.isArray(enabled)||!enabled.includes('quant-trading')) {
  console.error('Quant Trading absent des plugins actifs. Active-le dans Obsidian avant de continuer.');
  process.exit(1);
}
NODE
umask 077
mkdir -p "$HOME/.superia"
BACKUP="$(mktemp -d "$HOME/.superia/quant-trading-backup.XXXXXXXX")"
for f in main.js styles.css manifest.json; do
  [[ -f "$DST/$f" && ! -L "$DST/$f" ]] || { echo "Fichier absent ou lien : $f" >&2; exit 1; }
  cp "$DST/$f" "$BACKUP/$f"
  cmp "$DST/$f" "$BACKUP/$f"
done
rollback(){ for f in main.js styles.css manifest.json; do cp "$BACKUP/$f" "$DST/$f" || true; done; echo "Installation interrompue ; sauvegarde : $BACKUP" >&2; }
trap rollback ERR
for f in main.js styles.css manifest.json; do
  cp "$SRC/$f" "$DST/$f"
  cmp "$SRC/$f" "$DST/$f"
done
trap - ERR
echo "Plugin installé. Sauvegarde : $BACKUP"
node -p "require(process.argv[1]).version" "$DST/manifest.json"
for portpath in 8787/api/indicators 8787/api/backtest/status 8766/api/v1/ping; do
  if curl -fsS --max-time 8 -o /dev/null "http://127.0.0.1:$portpath"; then echo "API OK : $portpath"; else echo "API INDISPONIBLE : $portpath"; fi
done
echo "Relance Obsidian ; QuantCore doit afficher son accueil natif."
