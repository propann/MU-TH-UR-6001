#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: scripts/bootstrap-local.sh [--no-start]

Cree .env.local sans l'ecraser, valide la configuration locale puis demarre
la stack sur http://localhost:5678, sauf avec --no-start.
EOF
}

start=true
case "${1-}" in
  --no-start) start=false ;;
  -h|--help) usage; exit 0 ;;
  "") ;;
  *) echo "Erreur: option inconnue: $1" >&2; exit 2 ;;
esac

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${repo_root}"

if [[ ! -f .env.local ]]; then
  bash scripts/generate-secrets.sh --write .env.local --local
fi

bash scripts/preflight.sh --env-file .env.local --allow-http

if [[ "${start}" == true ]]; then
  docker compose --env-file .env.local -f compose.yaml -f compose.local.yaml \
    up -d --wait --wait-timeout 180
  bash scripts/healthcheck.sh \
    --env-file .env.local \
    --compose-file compose.yaml \
    --url http://localhost:5678
  printf '%s\n' "n8n local: http://localhost:5678"
fi
