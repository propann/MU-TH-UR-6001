#!/usr/bin/env bash
# Construit uniquement FreqUI et raccorde le plugin au coffre quotidien existant.
set -euo pipefail

project_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
component_root="${project_root}/components/freqtrade"
vault_path="${AZOTH_TRADING_VAULT:-/home/azoth/GoogleDrive/SuperIA-Vault}"
engine_name="${AZOTH_TRADING_ENGINE:-quantapex-freqtrade-core}"
env_path="${AZOTH_TRADING_ENV_FILE:-/home/azoth/serveur-local/sources/freqtrade/.env}"

if ! docker version --format '{{.Server.Version}}' >/dev/null 2>&1; then
  printf 'Docker est inaccessible depuis ce terminal. Lancer ce script sur le poste Linux hôte, avec le compte habituel.\n' >&2
  exit 1
fi
if [[ ! -f "$env_path" ]]; then
  printf 'Configuration privée existante introuvable : définir AZOTH_TRADING_ENV_FILE. Aucun secret généré.\n' >&2
  exit 1
fi
docker_project="$(docker inspect -f '{{ index .Config.Labels "com.docker.compose.project" }}' "$engine_name")"
if [[ -z "$docker_project" || "$docker_project" == '<no value>' ]]; then
  printf 'Nom du projet Compose du moteur introuvable : arrêt pour éviter un second déploiement.\n' >&2
  exit 1
fi

# Les secrets restent dans le conteneur. Seul le verdict dry-run sort de ce contrôle.
docker exec -i "$engine_name" python - <<'PY'
import base64
import json
import os
import sys
import urllib.request
try:
  http = urllib.request.build_opener(urllib.request.ProxyHandler({}))
  username = os.environ['FREQTRADE__API_SERVER__USERNAME']
  password = os.environ['FREQTRADE__API_SERVER__PASSWORD']
  auth = base64.b64encode((username + ':' + password).encode()).decode()
  req = urllib.request.Request('http://127.0.0.1:8080/api/v1/token/login', data=b'',
                               headers={'Authorization': 'Basic ' + auth}, method='POST')
  with http.open(req, timeout=10) as response:
    token = json.load(response)['access_token']
  req = urllib.request.Request('http://127.0.0.1:8080/api/v1/show_config',
                               headers={'Authorization': 'Bearer ' + token})
  with http.open(req, timeout=10) as response:
    config = json.load(response)
  if config.get('dry_run') is not True:
    raise ValueError()
except Exception:
  print('Impossible de confirmer le dry-run du moteur. Aucun service modifié.', file=sys.stderr)
  sys.exit(1)
print('OK — moteur existant authentifié, dry-run confirmé.')
PY

# L'adresse suit le serveur déjà renseigné dans le même coffre ; aucune IP imposée.
server_host="$(python3 - "$vault_path" <<'PY'
import ipaddress
import json
from pathlib import Path
import socket
import sys
from urllib.parse import urlsplit
try:
  path = Path(sys.argv[1]) / '.obsidian/plugins/superia-bridge/data.json'
  url = urlsplit(json.loads(path.read_text())['endpoint'])
  if url.scheme not in ('http', 'https') or url.username or url.password or not url.hostname:
    raise ValueError()
  addresses = {item[4][0] for item in socket.getaddrinfo(url.hostname, None, family=socket.AF_INET)}
  addresses = {value for value in addresses if ipaddress.ip_address(value).is_private and not ipaddress.ip_address(value).is_loopback}
  if len(addresses) != 1:
    raise ValueError()
  address = addresses.pop()
  # Valide que l'adresse LAN appartient bien à cet hôte avant de la publier.
  with socket.socket() as probe:
    probe.bind((address, 0))
  print(address)
except Exception:
  sys.exit('Adresse LAN du serveur non confirmée dans les préférences IA du coffre. Aucun réglage réseau modifié.')
PY
)"

compose=(docker compose --env-file "$env_path" -p "$docker_project"
  -f "$component_root/docker-compose.coolify.yml"
  -f "$component_root/docker-compose.frequi.yml" --profile trading-ui)

printf 'Construction de FreqUI Azoth ; le moteur et la console existants restent en place.\n'
"${compose[@]}" build freqtrade-ui
FREQUI_BIND_ADDRESS="$server_host" "${compose[@]}" up -d --no-deps freqtrade-ui
"${compose[@]}" exec -T freqtrade-ui nginx -t

ui_url="http://${server_host}:8766"
python3 - "$ui_url" <<'PY'
import json
import sys
import time
import urllib.error
import urllib.request
http = urllib.request.build_opener(urllib.request.ProxyHandler({}))
base = sys.argv[1]
for attempt in range(15):
  try:
    with http.open(base + '/healthz', timeout=3) as response:
      health = json.load(response)
    if health.get('ok') is not True or health.get('interface') != 'frequi-azoth':
      raise ValueError()
    break
  except (OSError, ValueError):
    if attempt == 14:
      sys.exit('FreqUI ne répond pas : préférences Obsidian laissées intactes.')
    time.sleep(2)
with http.open(base + '/api/v1/ping', timeout=5) as response:
  if json.load(response).get('status') != 'pong':
    sys.exit('Relais vers Freqtrade non confirmé : préférences Obsidian laissées intactes.')
try:
  http.open(base + '/api/v1/__route_non_publiee__', timeout=5)
except urllib.error.HTTPError as error:
  if error.code != 403:
    sys.exit('Filtrage du relais non confirmé : arrêt.')
else:
  sys.exit('Le relais publie une route non autorisée : arrêt.')
print('OK — FreqUI, relais Freqtrade et refus des routes non publiées.')
PY

python3 "$project_root/scripts/installer-plugin-trading.py" \
  --vault "$vault_path" --endpoint "${ui_url}/" --activate
# Retirer l'ancien panneau trading de l'IA uniquement après validation du nouveau.
# L'installateur sauvegarde les fichiers et refuse toute version installée inconnue.
node "$project_root/components/super-ia/scripts/installer-panneau-obsidian.mjs" "$vault_path"
printf 'Raccordement terminé : %s/ — ouvrir Quant Trading dans Obsidian.\n' "$ui_url"
