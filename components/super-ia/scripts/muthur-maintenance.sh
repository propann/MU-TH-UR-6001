#!/usr/bin/env bash
# Explicit deployment of research and Obsidian only. Never modifies trading services.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
cd "$ROOT"
export QUANT_LAN_IP="${QUANT_LAN_IP:-192.168.2.132}"
VAULT="${MUTHUR_VAULT:-$HOME/GoogleDrive/SuperIA-Vault}"
STATE="$HOME/.superia/maintenance"
umask 077
mkdir -p "$STATE"
MODE="${1:-status}"
COMPOSE=(docker compose --project-directory "$ROOT/components/freqtrade" -f "$ROOT/components/freqtrade/docker-compose.research.yml" -f "$ROOT/components/freqtrade/docker-compose.research.studio.yml" -f "$ROOT/components/freqtrade/docker-compose.research.lan.yml" --profile dashboard)
status(){
  echo "MU-TH-UR · $(git rev-parse --short HEAD)"
  systemctl --user is-active superia-web.service || true
  "${COMPOSE[@]}" ps dashboard lan-gateway
  for path in 8787/api/backtest/status 8766/api/v1/ping 8765/ia/api/chat/models; do
    printf '\n%s : ' "$path"
    curl -fsS --max-time 10 "http://$QUANT_LAN_IP:$path" || true
    echo
  done
  for plugin in quant-trading superia-bridge; do
    printf '%s : ' "$plugin"
    node -p 'require(process.argv[1]).version' "$VAULT/.obsidian/plugins/$plugin/manifest.json" || true
  done
}
tests(){
  node --check components/super-ia/integrations/obsidian/quant-trading/main.js
  node --check components/super-ia/scripts/mother-mcp.mjs
  node --check components/super-ia/scripts/mother-recipe.mjs
  node --check components/super-ia/scripts/mother-qualify.mjs
  bash -n components/super-ia/scripts/mother-cluster-control.sh
  bash -n components/super-ia/scripts/mother-quant-control.sh
  (cd components/super-ia && npm run build)
  node --test components/super-ia/tests/obsidian-entry.test.mjs components/super-ia/tests/mother-metrics.test.mjs components/super-ia/tests/mother-router.test.mjs components/super-ia/tests/mother-identity.test.mjs components/super-ia/tests/chat-node-pool-gpu.test.mjs components/super-ia/tests/chat-policy.test.mjs components/super-ia/tests/quant-tools.test.mjs components/super-ia/tests/quant-trading.test.mjs components/super-ia/tests/ollama-stream.test.mjs components/super-ia/tests/obsidian-bridge.test.mjs components/super-ia/tests/sonic-bridge-v2.test.mjs components/super-ia/tests/trading.test.mjs components/freqtrade/tests/frequi-azoth.test.mjs
  (cd components/freqtrade && python3 -m unittest discover -s tests -p test_strategy_studio.py)
}
idle(){
  curl -fsS --max-time 10 http://127.0.0.1:8787/api/backtest/status | python3 -c 'import json,sys; j=json.load(sys.stdin); assert j.get("status") in ("idle","completed","failed"), "Calcul actif ou état inconnu : arrêt"'
}
case "$MODE" in
  status) status;;
  check) tests;;
  quant-tools) shift; bash components/super-ia/scripts/mother-quant-control.sh "$@";;
  ai-cluster) shift; bash components/super-ia/scripts/mother-cluster-control.sh "$@";;
  ai-recipe) shift; node components/super-ia/scripts/mother-recipe.mjs "$@";;
  ai-qualify) shift; node components/super-ia/scripts/mother-qualify.mjs "$@";;
  ai-catalog) shift; node components/super-ia/scripts/mother-catalog.mjs "$@";;
  bench) shift; node components/super-ia/scripts/mother-bench.mjs "$@";;
  ai-deploy|ai-release)
    [[ "$(git branch --show-current)" == develop ]] || { echo "Branche develop requise"; exit 1; }
    [[ -z "$(git status --porcelain --untracked-files=no)" ]] || { echo "Modifications Git locales : arrêt"; exit 1; }
    exec 9>"$STATE/deploy.lock"; flock -n 9 || exit 1
    if [[ "$MODE" == ai-release ]] && { pgrep -x obsidian >/dev/null || pgrep -x Obsidian >/dev/null; }; then echo "Ferme Obsidian sur toutes les machines avant installation"; exit 1; fi
    git pull --ff-only origin develop
    tests
    systemctl --user restart superia-web.service
    ready=0
    for i in $(seq 1 30); do if curl -fsS --max-time 2 -o /dev/null http://127.0.0.1:3210/api/chat/models; then ready=1; break; fi; sleep 1; done
    [[ "$ready" == 1 ]] || { echo "Mother indisponible après redémarrage"; exit 1; }
    if [[ "$MODE" == ai-release ]]; then
      for endpoint in http://127.0.0.1:3210/api/ai/nodes http://127.0.0.1:3210/api/ai/metrics "http://$QUANT_LAN_IP:8765/ia/api/ai/nodes" "http://$QUANT_LAN_IP:8765/ia/api/ai/metrics"; do
        echo "Vérification $endpoint"
        curl -fsS --max-time 10 "$endpoint" >/dev/null || { echo "Échec de la route $endpoint ; installation plugin interrompue"; exit 1; }
      done
      node components/super-ia/scripts/installer-panneau-obsidian.mjs "$VAULT"
      echo "Mother et SuperIA Bridge mis à jour ; synchroniser Drive puis rouvrir Obsidian. Docker inchangé."
    else
      echo "Mother mise à jour : $(git rev-parse --short HEAD) ; Docker et plugins inchangés."
    fi
    ;;
  ai-status) journalctl --user -u superia-web.service -n 500 --no-pager -o cat | grep MOTHER_TIMING | tail -n 10 || true;;
  doctor) bash components/super-ia/scripts/recette-integration.sh;;
  deploy)
    exec 9>"$STATE/deploy.lock"
    flock -n 9 || { echo "Une maintenance est déjà active"; exit 1; }
    LOG="$STATE/deploy-$(date +%Y%m%d-%H%M%S).log"
    exec > >(tee -a "$LOG") 2>&1
    trap 'echo "Maintenance interrompue ; diagnostic : $LOG. Aucune suppression de volume effectuée."' ERR
    [[ "$(git branch --show-current)" == develop ]] || { echo "Branche develop requise"; exit 1; }
    [[ -z "$(git status --porcelain --untracked-files=no)" ]] || { echo "Modifications Git locales : arrêt"; exit 1; }
    if pgrep -x obsidian >/dev/null || pgrep -x Obsidian >/dev/null; then echo "Ferme Obsidian sur toutes les machines"; exit 1; fi
    idle
    # Preserve the opt-in LAN setting; refuse to silently disable an existing key.
    current="$(curl -fsS --max-time 10 http://127.0.0.1:8787/api/backtest/status)"
    if python3 -c 'import json,sys;sys.exit(0 if json.load(sys.stdin).get("lan_submit") else 1)' <<<"$current"; then
      [[ -n "${QUANT_LAN_RESEARCH_KEY:-}" ]] || { echo "Clé LAN déjà active : fournir la même variable avant maintenance"; exit 1; }
    fi
    git pull --ff-only origin develop
    tests
    idle
    "${COMPOSE[@]}" build lab
    # Python checks use the new image, without mounting or modifying the research volume.
    docker run --rm --network none --cpus=2 --memory=2g --cap-drop ALL --security-opt no-new-privileges --entrypoint python -v "$ROOT/components/freqtrade/tests:/opt/quant/tests:ro" -w /opt/quant quant-core/hyperliquid-lab:local -m unittest discover -s tests -p 'test_research_*.py'
    idle
    "${COMPOSE[@]}" up -d --no-deps --force-recreate dashboard lan-gateway
    for i in $(seq 1 30); do if curl -fsS --max-time 2 -o /dev/null http://127.0.0.1:8787/api/backtest/status; then break; fi; sleep 1; done
    curl -fsS --max-time 10 -o /dev/null http://127.0.0.1:8787/api/strategy/detail?name=IchiV1Research
    bash components/super-ia/scripts/install-quant-trading.sh "$VAULT"
    node components/super-ia/scripts/installer-panneau-obsidian.mjs "$VAULT"
    systemctl --user restart superia-web.service
    for i in $(seq 1 30); do if curl -fsS --max-time 2 -o /dev/null "http://$QUANT_LAN_IP:8765/ia/api/chat/models"; then break; fi; sleep 1; done
    bash components/super-ia/scripts/recette-integration.sh
    echo "Livraison $(git rev-parse --short HEAD) · journal : $LOG"
    echo "Synchroniser Drive puis relancer Obsidian. Aucun ordre réel envoyé."
    ;;
  *) echo "Usage : bash components/super-ia/scripts/muthur-maintenance.sh {status|check|doctor|bench|ai-catalog|ai-qualify|ai-recipe|ai-cluster|quant-tools|ai-status|ai-deploy|ai-release|deploy}"; exit 2;;
esac
