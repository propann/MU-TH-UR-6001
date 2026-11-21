#!/usr/bin/env bash
set -euo pipefail
umask 077

project_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
tts_root="/home/azoth/.superia/tts"
voice_name="fr_FR-siwis-medium"
node_bin="/home/azoth/.local/bin/node"

# Pas de poids vocaux ni d’environnement Python dans le coffre Drive.
if ! curl -fsSI --connect-timeout 5 --max-time 15 https://pypi.org/simple/piper-tts/ >/dev/null; then
  printf 'Téléchargement impossible ici. Relancer ce script dans un terminal normal du poste Azoth.\n' >&2
  exit 1
fi
mkdir -p -- "$tts_root/models"
chmod 700 -- "$tts_root" "$tts_root/models"
if command -v uv >/dev/null; then
  if [[ ! -x "$tts_root/venv/bin/python" ]]; then
    uv venv --python /usr/bin/python3 "$tts_root/venv"
  fi
  uv pip install --python "$tts_root/venv/bin/python" 'piper-tts==1.8.0'
else
  if [[ ! -x "$tts_root/venv/bin/python" ]]; then
    python3 -m venv "$tts_root/venv"
  fi
  "$tts_root/venv/bin/python" -m pip install 'piper-tts==1.8.0'
fi
if [[ ! -s "$tts_root/models/$voice_name.onnx" || ! -s "$tts_root/models/$voice_name.onnx.json" ]]; then
  (
    cd -- "$tts_root/models"
    "$tts_root/venv/bin/python" -m piper.download_voices "$voice_name"
  )
fi
curl -fsSL --connect-timeout 5 --max-time 30 \
  https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR/siwis/medium/MODEL_CARD \
  -o "$tts_root/models/SIWIS-MODEL_CARD.txt"
# Tester réellement le moteur, sans note privée et sans conserver l’audio.
printf '%s' '{"text":"Liaison équipage établie. Bonjour Azoth.","rate":0.9}' \
  | "$tts_root/venv/bin/python" "$project_root/scripts/piper-worker.py" "$tts_root/models/$voice_name.onnx" \
  | python3 -c 'import sys; a=sys.stdin.buffer.read(); assert len(a)>44 and a[:4]==b"RIFF" and a[8:12]==b"WAVE"; print("Voix Piper : synthèse WAV vérifiée.")'
sha256sum "$tts_root/models/$voice_name.onnx" "$tts_root/models/$voice_name.onnx.json" > "$tts_root/models/SHA256SUMS"
cd -- "$project_root"
"$node_bin" node_modules/typescript/bin/tsc -p tsconfig.json
"$node_bin" tests/speech.test.mjs
"$node_bin" tests/knowledge-chat.test.mjs
if systemctl --user show-environment >/dev/null 2>&1; then
  systemctl --user restart superia-web.service
  ready=false
  for attempt in {1..15}; do
    if curl -fsS --max-time 3 http://127.0.0.1:3210/api/speech/status | "$node_bin" --input-type=module -e 'let s=""; for await(const c of process.stdin)s+=c; process.exit(JSON.parse(s).available===true?0:1)'; then
      ready=true
      break
    fi
    sleep 1
  done
  if [[ "$ready" != true ]]; then
    printf 'Le moteur est installé mais le service ne confirme pas sa disponibilité. Vérifier superia-web.service.\n' >&2
    exit 1
  fi
else
  printf 'Moteur installé. Redémarrer le service sur le poste : systemctl --user restart superia-web.service\n'
fi
printf 'Choisir Piper dans les réglages du panneau Obsidian, puis Lire la réponse.\n'
