#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: scripts/backup.sh [--env-file FILE] [--compose-file FILE] [--output DIR]

Cree une sauvegarde datee de PostgreSQL et du volume n8n, avec manifeste et
sommes SHA-256. N'exporte jamais N8N_ENCRYPTION_KEY.
EOF
}

compose_file="${COMPOSE_FILE:-compose.yaml}"
env_file="${ENV_FILE:-}"
backup_root="${BACKUP_DIR:-backups}"

while (($#)); do
  case "$1" in
    --env-file) [[ $# -ge 2 ]] || exit 2; env_file="$2"; shift 2 ;;
    --compose-file) [[ $# -ge 2 ]] || exit 2; compose_file="$2"; shift 2 ;;
    --output) [[ $# -ge 2 ]] || exit 2; backup_root="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Erreur: option inconnue: $1" >&2; usage >&2; exit 2 ;;
  esac
done

for command_name in docker gzip sha256sum; do
  command -v "${command_name}" >/dev/null 2>&1 || {
    echo "Erreur: ${command_name} est requis." >&2
    exit 1
  }
done

compose=(docker compose)
[[ -z "${env_file}" ]] || compose+=(--env-file "${env_file}")
compose+=(-f "${compose_file}")

for service in postgres n8n; do
  "${compose[@]}" ps --status running --services | grep -qx "${service}" || {
    echo "Erreur: le service ${service} n'est pas en cours d'execution." >&2
    exit 1
  }
done

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
target="${backup_root}/${timestamp}"
umask 077
mkdir -p "${target}"

cleanup_incomplete() {
  if [[ -f "${target}/.incomplete" ]]; then
    find "${target}" -maxdepth 1 -type f -delete
    rmdir "${target}" 2>/dev/null || true
  fi
}
touch "${target}/.incomplete"
trap cleanup_incomplete EXIT

"${compose[@]}" exec -T postgres sh -c \
  'pg_dump --clean --if-exists --no-owner --no-privileges -U "$POSTGRES_USER" "$POSTGRES_DB"' \
  | gzip -9 > "${target}/postgres.sql.gz"

"${compose[@]}" exec -T n8n sh -c \
  'tar -C /home/node -czf - .n8n' \
  > "${target}/n8n-data.tar.gz"

{
  printf 'created_utc=%s\n' "${timestamp}"
  printf 'compose_file=%s\n' "${compose_file}"
  printf 'source_commit=%s\n' "$(git rev-parse HEAD 2>/dev/null || printf 'unknown')"
  printf '%s\n' 'encryption_key_included=false'
} > "${target}/manifest.txt"

"${compose[@]}" config --images | sort -u > "${target}/images.txt"

(
  cd "${target}"
  sha256sum postgres.sql.gz n8n-data.tar.gz manifest.txt images.txt > SHA256SUMS
)

rm "${target}/.incomplete"
trap - EXIT

printf 'Sauvegarde creee et verifiee: %s\n' "${target}"
printf '%s\n' "Conserver N8N_ENCRYPTION_KEY separement: elle n'est jamais copiee ici."
