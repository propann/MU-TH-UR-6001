#!/usr/bin/env bash
# Déployer uniquement le serveur IA et le bridge dans le coffre existant.
set -euo pipefail

project_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
ai_root="$project_root/components/super-ia"
dropin_root="/home/azoth/.config/systemd/user/superia-web.service.d"
dropin_path="$dropin_root/90-muthur-source.conf"
vault_path="/home/azoth/GoogleDrive/SuperIA-Vault"
backup_root="$(mktemp -d /home/azoth/.superia/ia-deploiement-XXXXXXXX)"

if ! systemctl --user show-environment >/dev/null 2>&1; then
  printf 'Le bus utilisateur est inaccessible. Exécuter depuis le terminal Pop!_OS de la session Azoth.\n' >&2
  exit 1
fi
node_bin="$(command -v node)"
command -v npm >/dev/null
command -v curl >/dev/null
command -v rg >/dev/null
printf '[1/4] Compilation du serveur IA…\n'
(cd -- "$ai_root" && npm run build)

mkdir -p -- "$dropin_root"
cat > "$backup_root/proposed.conf" <<EOF
# Source unifiée MU-TH-UR ; généré par appliquer-correctif-ia.sh
[Service]
WorkingDirectory=$ai_root
ExecStart=
ExecStart=$node_bin $ai_root/dist/index.js web --host 127.0.0.1 --port 3210 --obsidian-port 8765
EOF
had_previous=0
if [[ -e "$dropin_path" || -L "$dropin_path" ]]; then
  if [[ -L "$dropin_path" ]] || ! head -n 1 "$dropin_path" | rg -q '^# Source unifiée MU-TH-UR'; then
    printf 'Drop-in existant non reconnu : aucun service modifié.\n' >&2
    exit 1
  fi
  cp -- "$dropin_path" "$backup_root/previous.conf"
  had_previous=1
fi
rollback() {
  if [[ "$had_previous" == 1 ]]; then
    cp -- "$backup_root/previous.conf" "$dropin_path"
  else
    rm -f -- "$dropin_path"
  fi
  systemctl --user daemon-reload
  systemctl --user restart superia-web.service || true
  printf 'Ancienne configuration IA rétablie. Sauvegarde : %s\n' "$backup_root" >&2
}
printf '[2/4] Activation de la source corrigée ; redémarrage du seul serveur IA…\n'
cp -- "$backup_root/proposed.conf" "$dropin_path"
if ! systemctl --user daemon-reload || ! systemctl --user restart superia-web.service; then
  rollback
  exit 1
fi
healthy=0
for attempt in {1..15}; do
  if curl --fail --silent --max-time 3 http://127.0.0.1:3210/healthz >/dev/null; then
    healthy=1
    break
  fi
  sleep 1
done
if [[ "$healthy" != 1 ]]; then
  rollback
  exit 1
fi
printf '[3/4] Installation vérifiée du bridge IA dans le coffre quotidien…\n'
timeout 60 "$node_bin" "$ai_root/scripts/installer-panneau-obsidian.mjs" "$vault_path"
printf '[4/4] Diagnostic réel des modèles et du chat local…\n'
python3 - <<'PY'
import json
import os
import re
import urllib.request
http = urllib.request.build_opener(urllib.request.ProxyHandler({}))
base = 'http://127.0.0.1:3210'
with http.open(base + '/api/chat/models', timeout=15) as response:
  models = json.load(response)['models']
if not models:
  raise SystemExit('Aucun modèle Ollama disponible. Vérifier Ollama et le poste Windows.')
model = os.environ.get('SUPERIA_TEST_MODEL') or models[0]['name']
payload = {'provider':'ollama', 'model':model, 'think':False, 'maxTokens':128,
           'vaultContext':True, 'memoryContext':False,
           'messages':[{'role':'user','content':'Comment t’appelles-tu ? Réponds en une phrase. Aucun outil nécessaire.'}]}
request = urllib.request.Request(base + '/api/chat', data=json.dumps(payload).encode(), headers={'Content-Type':'application/json'})
with http.open(request, timeout=190) as response:
  result = json.load(response)
if not str(result.get('message', '')).strip():
  raise SystemExit('Le modèle a répondu sans texte.')
print('OK — une réponse réelle reçue du modèle local : ' + model)
if not re.search(r'\b(mother|maman)\b', result['message'], re.I):
  raise SystemExit('Le chat répond mais le modèle ne donne pas encore l’identité MOTHER / MAMAN attendue.')
print('OK — identité MOTHER / MAMAN reconnue par le modèle.')
for warning in result.get('warnings', []):
  print('AVERTISSEMENT — ' + warning)
PY
printf 'Serveur IA corrigé actif. Laisser Drive synchroniser puis recharger le plugin IA. Sauvegarde : %s\n' "$backup_root"
