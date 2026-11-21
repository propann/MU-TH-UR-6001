#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: scripts/healthcheck.sh [--env-file FILE] [--compose-file FILE] [--url URL]

Verifie PostgreSQL, l'etat des trois services, la readiness interne et,
optionnellement, l'URL HTTPS publique.
EOF
}

compose_file="${COMPOSE_FILE:-compose.yaml}"
env_file="${ENV_FILE:-}"
public_url=""

while (($#)); do
  case "$1" in
    --env-file) [[ $# -ge 2 ]] || exit 2; env_file="$2"; shift 2 ;;
    --compose-file) [[ $# -ge 2 ]] || exit 2; compose_file="$2"; shift 2 ;;
    --url) [[ $# -ge 2 ]] || exit 2; public_url="${2%/}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Erreur: option inconnue: $1" >&2; exit 2 ;;
  esac
done

command -v docker >/dev/null 2>&1 || { echo "Erreur: docker est requis." >&2; exit 1; }

compose=(docker compose)
[[ -z "${env_file}" ]] || compose+=(--env-file "${env_file}")
compose+=(-f "${compose_file}")

running_services="$("${compose[@]}" ps --status running --services)"
for service in postgres n8n n8n-runner; do
  grep -qx "${service}" <<<"${running_services}" || {
    echo "Erreur: ${service} n'est pas en cours d'execution." >&2
    exit 1
  }
done

"${compose[@]}" exec -T postgres sh -c \
  'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"' >/dev/null

"${compose[@]}" exec -T n8n node -e \
  "fetch('http://127.0.0.1:5678/healthz/readiness').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

if [[ -n "${public_url}" ]]; then
  command -v curl >/dev/null 2>&1 || { echo "Erreur: curl est requis avec --url." >&2; exit 1; }
  [[ "${public_url}" == https://* || "${public_url}" == http://localhost:* ]] || {
    echo "Erreur: l'URL publique doit utiliser HTTPS." >&2
    exit 1
  }
  curl --fail --silent --show-error --max-time 15 \
    "${public_url}/healthz/readiness" >/dev/null
fi

echo "Healthcheck reussi: PostgreSQL, n8n et task runner sont en cours d'execution."
