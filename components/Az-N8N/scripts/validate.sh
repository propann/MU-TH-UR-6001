#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: scripts/validate.sh

Valide Compose, les scripts, les workflows et le preflight. Aucun conteneur
n'est demarre.
EOF
}

case "${1-}" in
  -h|--help) usage; exit 0 ;;
  "") ;;
  *) echo "Erreur: option inconnue: $1" >&2; exit 2 ;;
esac

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${repo_root}"

for command_name in docker python3 openssl; do
  command -v "${command_name}" >/dev/null 2>&1 || {
    echo "Erreur: ${command_name} est requis pour la validation complete." >&2
    exit 1
  }
done

temporary_dir="$(mktemp -d)"
temporary_env="${temporary_dir}/runtime.env"
trap 'rm -f "${temporary_env}"; rmdir "${temporary_dir}" 2>/dev/null || true' EXIT
bash scripts/generate-secrets.sh --write "${temporary_env}" >/dev/null

bash scripts/preflight.sh --env-file "${temporary_env}"
python3 scripts/validate-workflows.py

for script in scripts/*.sh; do
  bash -n "${script}"
done

if grep -REn '(^|[[:space:]])WEBHOOK_URL[=:]' compose.yaml .env.example scripts 2>/dev/null; then
  echo "Erreur: utiliser N8N_WEBHOOK_URL; WEBHOOK_URL est depreciee." >&2
  exit 1
fi

if grep -REn 'n8n[^[:space:]]*:latest|N8N_VERSION=latest' compose.yaml .env.example 2>/dev/null; then
  echo "Erreur: les images n8n doivent utiliser une version precise." >&2
  exit 1
fi

echo "Validation statique reussie. Aucun conteneur n'a ete demarre."
