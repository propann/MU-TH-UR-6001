#!/usr/bin/env bash
# Read-only checks; never rebuild or restart a running service.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
cd "$ROOT"
fail=0
check(){ printf '\n>>> %s\n' "$1"; shift; if "$@"; then printf 'OK\n'; else printf 'ECHEC\n'; fail=1; fi; }
check "Quant Trading syntax" node --check components/super-ia/integrations/obsidian/quant-trading/main.js
check "Quant Trading native interface" node --test components/super-ia/tests/quant-trading.test.mjs
check "SuperIA TypeScript" bash -c 'cd components/super-ia && npm run build'
check "Mother, Sonic et intégration Obsidian" node --test components/super-ia/tests/ollama-stream.test.mjs components/super-ia/tests/obsidian-bridge.test.mjs components/super-ia/tests/sonic-bridge-v2.test.mjs components/super-ia/tests/trading.test.mjs
check "FreqUI policy" node --test components/freqtrade/tests/frequi-azoth.test.mjs
for route in inventory experiments strategies 'strategy/detail?name=IchiV1Research' indicators composer/catalog backtest/status hyperopt/history; do
 check "Research $route" curl -fsS --max-time 10 -o /dev/null "http://127.0.0.1:8787/api/$route"
done
check "Freqtrade ping" curl -fsS --max-time 10 http://127.0.0.1:8766/api/v1/ping
if [[ -n "${QUANT_LAN_IP:-}" ]]; then
 for path in 8787/api/inventory 8787/api/backtest/status 8766/api/v1/ping; do
  check "LAN $path" curl -fsS --max-time 10 -o /dev/null "http://$QUANT_LAN_IP:$path"
 done
fi
printf '\nRecette automatique : %s\n' "$([[ $fail == 0 ]] && echo OK || echo ECHECS)"
exit "$fail"
