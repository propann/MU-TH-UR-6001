#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: scripts/preflight.sh [--env-file FILE] [--allow-http] [--skip-compose]

Controle les secrets, URLs, versions et la configuration Compose avant un
deploiement. Les variables deja exportees ont priorite sur le fichier.
EOF
}

env_file=".env"
allow_http=false
skip_compose=false

while (($#)); do
  case "$1" in
    --env-file)
      [[ $# -ge 2 ]] || { echo "Erreur: --env-file exige un chemin." >&2; exit 2; }
      env_file="$2"
      shift 2
      ;;
    --allow-http)
      allow_http=true
      shift
      ;;
    --skip-compose)
      skip_compose=true
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Erreur: option inconnue: $1" >&2
      exit 2
      ;;
  esac
done

[[ -f "${env_file}" ]] || {
  echo "Erreur: fichier d'environnement introuvable: ${env_file}" >&2
  exit 1
}

value_for() {
  local key="$1"
  local exported_value="${!key-}"
  if [[ -n "${exported_value}" ]]; then
    printf '%s' "${exported_value}"
    return
  fi

  awk -F= -v key="${key}" '
    $0 !~ /^[[:space:]]*#/ && $1 == key {
      sub(/^[^=]*=/, "")
      value=$0
    }
    END { gsub(/\r$/, "", value); print value }
  ' "${env_file}"
}

failures=0
fail() {
  echo "ERREUR: $*" >&2
  failures=$((failures + 1))
}

postgres_password="$(value_for POSTGRES_PASSWORD)"
encryption_key="$(value_for N8N_ENCRYPTION_KEY)"
runner_token="$(value_for N8N_RUNNERS_AUTH_TOKEN)"
host="$(value_for N8N_HOST)"
protocol="$(value_for N8N_PROTOCOL)"
editor_url="$(value_for N8N_EDITOR_BASE_URL)"
webhook_url="$(value_for N8N_WEBHOOK_URL)"
n8n_version="$(value_for N8N_VERSION)"

for pair in \
  "POSTGRES_PASSWORD:${postgres_password}" \
  "N8N_ENCRYPTION_KEY:${encryption_key}" \
  "N8N_RUNNERS_AUTH_TOKEN:${runner_token}"; do
  key="${pair%%:*}"
  value="${pair#*:}"
  [[ ${#value} -ge 32 ]] || fail "${key} doit contenir au moins 32 caracteres."
  [[ ! "${value}" =~ [[:space:]] ]] || fail "${key} ne doit contenir aucun espace."
  normalized_value="$(printf '%s' "${value}" | tr '[:upper:]' '[:lower:]')"
  [[ ! "${normalized_value}" =~ (change|example|validation|not-a-secret|password) ]] || \
    fail "${key} ressemble a une valeur d'exemple."
done

[[ "${postgres_password}" != "${encryption_key}" && \
   "${postgres_password}" != "${runner_token}" && \
   "${encryption_key}" != "${runner_token}" ]] || fail "Les trois secrets doivent etre differents."

[[ "${host}" =~ ^([A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?|localhost)$ && \
   "${host}" != *..* ]] || \
  fail "N8N_HOST doit etre un nom d'hote sans protocole ni chemin."
[[ "${n8n_version}" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || \
  fail "N8N_VERSION doit etre une version precise, jamais latest."

if [[ "${allow_http}" == true ]]; then
  [[ "${protocol}" == "http" || "${protocol}" == "https" ]] || fail "N8N_PROTOCOL invalide."
else
  [[ "${protocol}" == "https" ]] || fail "HTTPS est obligatoire hors mode local."
fi

expected_base="${protocol}://${host}"
[[ "${editor_url}" == "${expected_base}" || ( "${host}" == "localhost" && "${editor_url}" == "${expected_base}:5678" ) ]] || \
  fail "N8N_EDITOR_BASE_URL doit correspondre a N8N_HOST et N8N_PROTOCOL, sans slash final."
[[ "${webhook_url}" == "${expected_base}" || ( "${host}" == "localhost" && "${webhook_url}" == "${expected_base}:5678" ) ]] || \
  fail "N8N_WEBHOOK_URL doit correspondre a l'URL publique, sans slash final."

if ((failures > 0)); then
  printf '%s\n' "Preflight refuse: ${failures} erreur(s)." >&2
  exit 1
fi

if [[ "${skip_compose}" == false ]]; then
  command -v docker >/dev/null 2>&1 || {
    echo "Erreur: docker est requis sauf avec --skip-compose." >&2
    exit 1
  }
  docker compose --env-file "${env_file}" -f compose.yaml config --quiet
fi

echo "Preflight reussi: secrets, URLs, version et Compose coherents."
