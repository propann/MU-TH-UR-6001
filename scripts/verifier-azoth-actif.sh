#!/usr/bin/env bash
set -euo pipefail

errors=0
check_url() {
  local label="$1"
  local url="$2"
  local curl_args=(-fsS --max-time 3)
  if curl "${curl_args[@]}" "$url" >/dev/null; then
    printf 'OK      %s\n' "$label"
  else
    printf 'ATTENTE %s\n' "$label"
    errors=$((errors + 1))
  fi
}

check_url "Ollama" "http://127.0.0.1:11434/api/version"
obsidian_url="${AZOTH_OBSIDIAN_URL:-http://127.0.0.1:8765}"
quant_url="${QUANT_CORE_URL:-http://127.0.0.1:3000/quant}"
check_url "Entrée Obsidian" "${obsidian_url}/healthz"
check_url "Quant Core local" "${quant_url}/api/health"

for container in quantapex-freqtrade-core quantapex-rack-agent quantapex-ui-terminal; do
  if [ "$(docker inspect -f '{{.State.Running}}' "$container" 2>/dev/null)" = "true" ]; then
    printf 'OK      conteneur %s\n' "$container"
  else
    printf 'ATTENTE conteneur %s\n' "$container"
    errors=$((errors + 1))
  fi
done

printf '\nPoints en attente : %d\n' "$errors"
exit "$errors"
