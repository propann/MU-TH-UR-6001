#!/usr/bin/env bash
set -euo pipefail

project_root="/home/azoth/Projets/Azoth-Ultime"
capture_dir="${project_root}/docs/captures"
firefox_bin="${FIREFOX_BIN:-/usr/bin/firefox}"

if [[ ! -x "${firefox_bin}" ]]; then
  echo "ERREUR  Firefox introuvable : ${firefox_bin}"
  exit 1
fi

mkdir -p "${capture_dir}"

capture() {
  local name="$1"
  local url="$2"

  "${firefox_bin}" --headless --no-remote \
    --screenshot "${capture_dir}/${name}.png" \
    --window-size 1440,1000 "${url}"
  echo "CRÉÉ    ${capture_dir}/${name}.png"
}

capture "diagnostic-ia-prive" "${SUPERIA_URL:-http://127.0.0.1:3210/}"
capture "diagnostic-quant-prive" "${QUANT_CORE_URL:-http://127.0.0.1:3000/quant/}"

echo "Le panneau principal doit être capturé manuellement dans Obsidian."
echo "ATTENTION  Relire chaque image avant git add -f docs/captures/*.png"
