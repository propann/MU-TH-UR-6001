#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: scripts/generate-secrets.sh [--write FILE] [--local]

Sans option, affiche trois secrets a copier dans Coolify.
--write FILE  cree un fichier d'environnement complet sans l'ecraser
--local       configure ce fichier pour http://localhost:5678
EOF
}

output_file=""
local_mode=false

while (($#)); do
  case "$1" in
    --write)
      [[ $# -ge 2 ]] || { echo "Erreur: --write exige un chemin." >&2; exit 2; }
      output_file="$2"
      shift 2
      ;;
    --local)
      local_mode=true
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Erreur: option inconnue: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

command -v openssl >/dev/null 2>&1 || {
  echo "Erreur: openssl est requis." >&2
  exit 1
}

postgres_password="$(openssl rand -hex 32)"
encryption_key="$(openssl rand -hex 32)"
runner_token="$(openssl rand -hex 32)"

if [[ -z "${output_file}" ]]; then
  printf '%s\n' "# Copier ces lignes dans Coolify ou dans un fichier .env prive."
  printf 'POSTGRES_PASSWORD=%s\n' "${postgres_password}"
  printf 'N8N_ENCRYPTION_KEY=%s\n' "${encryption_key}"
  printf 'N8N_RUNNERS_AUTH_TOKEN=%s\n' "${runner_token}"
  exit 0
fi

[[ ! -e "${output_file}" ]] || {
  echo "Erreur: ${output_file} existe deja; aucun ecrasement effectue." >&2
  exit 1
}

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
template="${repo_root}/.env.example"
[[ -f "${template}" ]] || { echo "Erreur: ${template} est introuvable." >&2; exit 1; }

umask 077
mkdir -p "$(dirname "${output_file}")"
temporary_file="$(mktemp "${output_file}.tmp.XXXXXX")"
trap 'rm -f "${temporary_file}"' EXIT

awk \
  -v pg="${postgres_password}" \
  -v key="${encryption_key}" \
  -v runner="${runner_token}" \
  -v local_mode="${local_mode}" '
  /^POSTGRES_PASSWORD=/ { print "POSTGRES_PASSWORD=" pg; next }
  /^N8N_ENCRYPTION_KEY=/ { print "N8N_ENCRYPTION_KEY=" key; next }
  /^N8N_RUNNERS_AUTH_TOKEN=/ { print "N8N_RUNNERS_AUTH_TOKEN=" runner; next }
  local_mode == "true" && /^N8N_HOST=/ { print "N8N_HOST=localhost"; next }
  local_mode == "true" && /^N8N_PROTOCOL=/ { print "N8N_PROTOCOL=http"; next }
  local_mode == "true" && /^N8N_EDITOR_BASE_URL=/ { print "N8N_EDITOR_BASE_URL=http://localhost:5678"; next }
  local_mode == "true" && /^N8N_WEBHOOK_URL=/ { print "N8N_WEBHOOK_URL=http://localhost:5678"; next }
  local_mode == "true" && /^N8N_SECURE_COOKIE=/ { print "N8N_SECURE_COOKIE=false"; next }
  { print }
' "${template}" > "${temporary_file}"

mv "${temporary_file}" "${output_file}"
trap - EXIT
chmod 600 "${output_file}"
printf 'Fichier prive cree: %s\n' "${output_file}"
