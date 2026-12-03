#!/usr/bin/env bash
set -euo pipefail
# Données synthétiques exclusivement ; exécution sur runner isolé.
base=http://127.0.0.1:18443
host=mother-autonomy.invalid
tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
auth=(-u mother:synthetic-recipe-only)
origin=(-H "Origin: https://$host")
json=(-H 'Content-Type: application/json')
check() {
  local expected=$1; shift
  local code
  code=$(curl -sS --max-time 20 -o "$tmp" -w '%{http_code}' -H "Host: $host" "$@")
  if [[ "$code" != "$expected" ]]; then
    printf 'FAIL expected=%s actual=%s\n' "$expected" "$code" >&2
    exit 1
  fi
}
check 200 "$base/healthz"
check 401 "$base/desktop/"
check 200 "${auth[@]}" "$base/desktop/"
check 200 "${auth[@]}" "$base/api/modules"
check 401 "$base/sonic"
check 401 "$base/arcade/"
check 200 "${auth[@]}" "$base/sonic"
check 200 "${auth[@]}" "$base/sonic/"
check 200 "${auth[@]}" "$base/arcade/"
check 404 "${auth[@]}" "$base/api/system/overview"
check 404 "${auth[@]}" "$base/api/console/x"
check 404 "${auth[@]}" "$base/api/vaults"
check 404 "${auth[@]}" "$base/api/vaults/mount"
check 503 "${auth[@]}" "$base/api/chat/models"
check 200 "${auth[@]}" "$base/api/docs/tree?vault=memory&path="
note='{"vault":"memory","path":"cloud-ci.md","content":"# Synthetic cloud recipe"}'
check 403 "${auth[@]}" "${json[@]}" -d "$note" "$base/api/docs/file"
check 403 "${auth[@]}" "${json[@]}" -H 'Origin: https://untrusted.invalid' -d "$note" "$base/api/docs/file"
check 201 "${auth[@]}" "${origin[@]}" "${json[@]}" -d "$note" "$base/api/docs/file"
check 200 "${auth[@]}" "$base/api/docs/file?vault=memory&path=cloud-ci.md"
grep -q 'Synthetic cloud recipe' "$tmp"
check 200 "${auth[@]}" "${origin[@]}" "${json[@]}" -d '{"vault":"memory","query":"Synthetic"}' "$base/api/docs/search"
grep -q 'cloud-ci.md' "$tmp"
docker compose restart mother-core
for attempt in $(seq 1 30); do
  if curl -fsS --max-time 3 "$base/healthz" >/dev/null; then break; fi
  sleep 2
done
check 200 "${auth[@]}" "$base/api/docs/file?vault=memory&path=cloud-ci.md"
grep -q 'Synthetic cloud recipe' "$tmp"
echo 'PASS cloud recipe: authentication, origin, route isolation, memory persistence'
