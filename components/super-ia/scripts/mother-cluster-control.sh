#!/usr/bin/env bash
# Explicit catalogue installation, no network configuration or Docker changes.
set -euo pipefail
umask 077
action="${1:-status}"
unit=superia-web.service
drop="$HOME/.config/systemd/user/$unit.d/50-mother-catalog.conf"
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
cd "$root"
case "$action" in
 status)
  curl -fsS --max-time 10 http://127.0.0.1:3210/api/ai/nodes | python3 -c 'import json,sys; d=json.load(sys.stdin); print("router:",d.get("router")); print("nodes:",[(n.get("name"),n.get("online"),n.get("configured")) for n in d.get("nodes",[])])'
  exit ;;
 enable-local|enable-dual|disable) ;;
 *) echo "Usage: muthur ai-cluster {status|enable-local|enable-dual|disable}"; exit 2 ;;
esac
systemctl --user is-active --quiet "$unit"
mkdir -p "$HOME/.superia/maintenance"
exec 9>"$HOME/.superia/maintenance/deploy.lock"
flock -n 9 || { echo "Maintenance en cours"; exit 1; }
[[ ! -L "$drop" ]] || { echo "Lien symbolique refusé"; exit 1; }
if [[ -e "$drop" ]]; then
 [[ -f "$drop" ]] && grep -qx '# Managed by mother-cluster-control' "$drop" || { echo "Configuration personnalisée : arrêt"; exit 1; }
fi
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
if [[ -f "$drop" ]]; then cp "$drop" "$temp/previous"; fi
if [[ "$action" != disable ]]; then
 args=()
 [[ "$action" != enable-dual ]] || args+=(--windows)
 node components/super-ia/scripts/mother-catalog.mjs "${args[@]}" > "$temp/catalog.json"
 # Preserve existing local default and refuse silently incomplete local model catalogues.
 python3 - "$temp/catalog.json" "$action" > "$temp/next" <<'PY'
import json,sys,re
targets=json.load(open(sys.argv[1]))
assert any(t['port']==11434 and t['model']=='qwen3:8b' for t in targets), 'qwen3:8b Linux obligatoire pour le secours'
assert all(re.fullmatch(r'[a-zA-Z0-9._:/-]{1,180}', t['model']) and re.fullmatch(r'(?:sha256:)?[a-fA-F0-9]{64}',t['digest']) for t in targets)
assert len(targets)<=32
if sys.argv[2]=='enable-dual':
    assert any(t['port']==11435 for t in targets)
print('# Managed by mother-cluster-control\n[Service]')
# systemd quoted Environment uses single quotes here, JSON has no apostrophes after validation.
print("Environment='SUPERIA_LOCAL_CHAT_TARGETS="+json.dumps(targets,separators=(',',':'))+"'")
# Keep Linux preferred by default until the operator explicitly changes preference.
print('Environment=MOTHER_PREFER_WINDOWS_GPU=0')
PY
 expected=catalogue
else
 printf '# Managed by mother-cluster-control\n[Service]\nEnvironment=SUPERIA_LOCAL_CHAT_TARGETS=\nEnvironment=MOTHER_PREFER_WINDOWS_GPU=0\n' > "$temp/next"
 expected=local
fi
mkdir -p "$(dirname "$drop")"
stage=$(mktemp "$(dirname "$drop")/.mother-catalog.XXXXXXXX")
cp "$temp/next" "$stage"
mv "$stage" "$drop"
verify(){
 for i in $(seq 1 30); do
  if curl -fsS --max-time 8 http://127.0.0.1:3210/api/ai/nodes 2>/dev/null | python3 -c 'import json,sys; d=json.load(sys.stdin); assert d.get("router")==sys.argv[1]; assert any(n.get("name")=="Pop!_OS" and n.get("online") for n in d["nodes"]); assert sys.argv[2]!="enable-dual" or any(n.get("name")=="Windows" and n.get("online") and n.get("configured") for n in d["nodes"])' "$expected" "$action" 2>/dev/null; then return 0; fi
  sleep 1
 done
 return 1
}
if systemctl --user daemon-reload && systemctl --user restart "$unit" && verify; then
 echo "Catalogue $expected validé. Docker et réseau inchangés."
else
 echo "Échec : restauration de la configuration précédente."
 if [[ -f "$temp/previous" ]]; then cp "$temp/previous" "$drop"; else rm -f "$drop"; fi
 systemctl --user daemon-reload
 systemctl --user restart "$unit"
 exit 1
fi
