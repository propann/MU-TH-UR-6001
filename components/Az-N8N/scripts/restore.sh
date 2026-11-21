#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: scripts/restore.sh BACKUP_DIR [--env-file FILE] [--compose-file FILE] --yes

Restaure PostgreSQL et /home/node/.n8n. Une sauvegarde automatique de l'etat
courant est creee avant toute modification. Tester d'abord sur une stack isolee.
EOF
}

[[ $# -ge 1 ]] || { usage >&2; exit 2; }
backup_path="$1"
shift
compose_file="${COMPOSE_FILE:-compose.yaml}"
env_file="${ENV_FILE:-}"
confirmed=false

while (($#)); do
  case "$1" in
    --env-file) [[ $# -ge 2 ]] || exit 2; env_file="$2"; shift 2 ;;
    --compose-file) [[ $# -ge 2 ]] || exit 2; compose_file="$2"; shift 2 ;;
    --yes) confirmed=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Erreur: option inconnue: $1" >&2; exit 2 ;;
  esac
done

[[ "${confirmed}" == true ]] || {
  echo "Restauration refusee: relancer avec --yes apres verification du chemin." >&2
  exit 1
}
[[ -d "${backup_path}" ]] || { echo "Erreur: sauvegarde introuvable: ${backup_path}" >&2; exit 1; }

for file in postgres.sql.gz n8n-data.tar.gz SHA256SUMS; do
  [[ -f "${backup_path}/${file}" ]] || { echo "Erreur: ${file} manque." >&2; exit 1; }
done

for command_name in docker gzip sha256sum; do
  command -v "${command_name}" >/dev/null 2>&1 || { echo "Erreur: ${command_name} est requis." >&2; exit 1; }
done

(
  cd "${backup_path}"
  sha256sum --check SHA256SUMS
)

compose=(docker compose)
backup_args=(--compose-file "${compose_file}")
[[ -z "${env_file}" ]] || {
  compose+=(--env-file "${env_file}")
  backup_args+=(--env-file "${env_file}")
}
compose+=(-f "${compose_file}")

pre_restore_root="backups/pre-restore"
bash scripts/backup.sh "${backup_args[@]}" --output "${pre_restore_root}"

restart_services() {
  "${compose[@]}" up -d postgres n8n n8n-runner >/dev/null 2>&1 || true
}
trap restart_services EXIT

"${compose[@]}" stop n8n-runner n8n
"${compose[@]}" up -d postgres

gzip -dc "${backup_path}/postgres.sql.gz" | \
  "${compose[@]}" exec -T postgres sh -c \
    'psql --set ON_ERROR_STOP=on -U "$POSTGRES_USER" -d "$POSTGRES_DB"'

"${compose[@]}" run --rm --no-deps -T --entrypoint sh n8n -c \
  'find /home/node/.n8n -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +; tar -C /home/node -xzf -' \
  < "${backup_path}/n8n-data.tar.gz"

"${compose[@]}" up -d --wait --wait-timeout 180 postgres n8n n8n-runner
trap - EXIT

health_args=(--compose-file "${compose_file}")
[[ -z "${env_file}" ]] || health_args+=(--env-file "${env_file}")
bash scripts/healthcheck.sh "${health_args[@]}"

echo "Restauration terminee. Verifier maintenant un workflow manuel et un webhook."
