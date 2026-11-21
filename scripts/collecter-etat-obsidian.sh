#!/usr/bin/env bash
# Diagnostic du poste réel : lecture seule, rapport privé, aucun secret collecté.
set -euo pipefail
umask 077

python3 - <<'PY'
import datetime
import json
import pathlib
import re
import socket
import sqlite3
import subprocess
import urllib.error
import urllib.request

home = pathlib.Path('/home/azoth')
root = home / '.superia/audits'
root.mkdir(parents=True, exist_ok=True, mode=0o700)
stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
report = {'created_at': stamp, 'host': socket.gethostname(), 'read_only': True, 'commands': [], 'http': []}

def command(label, args, timeout=6):
  try:
    result = subprocess.run(args, capture_output=True, text=True, timeout=timeout)
    item = {'check': label, 'exit': result.returncode, 'stdout': result.stdout[:20000], 'stderr': result.stderr[:2000]}
  except (OSError, subprocess.TimeoutExpired) as error:
    item = {'check': label, 'exit': None, 'error': type(error).__name__}
  report['commands'].append(item)
  print(label + ' : ' + ('OK' if item['exit'] == 0 else 'à vérifier'), flush=True)
  return item

command('service', ['systemctl', '--user', 'show', 'superia-web.service', '--property=ActiveState,SubState,MainPID,ExecMainStatus,ActiveEnterTimestamp,FragmentPath'])
ipv4 = command('ipv4', ['ip', '-j', '-4', 'addr'])
command('routes', ['ip', '-j', '-4', 'route'])
ports = command('ports', ['ss', '-lntp'])
if 'stdout' in ports:
  ports['stdout'] = '\n'.join(line for line in ports['stdout'].splitlines() if re.search(r':(?:8765|3210|11434|3000)\b', line))
name_result = command('nom-local', ['getent', 'ahostsv4', 'pop-os.local'], 4)
try:
  interfaces = json.loads(ipv4.get('stdout', '[]'))
  physical = {address.get('local') for interface in interfaces if interface.get('ifname') in ['wlp7s0', 'enp6s0'] for address in interface.get('addr_info', []) if isinstance(address.get('local'), str)}
  resolved = {line.split()[0] for line in name_result.get('stdout', '').splitlines() if line.split()}
  report['name_validation'] = {'resolved': sorted(resolved), 'physical': sorted(physical), 'physical_address_found': bool(resolved & physical)}
  if resolved and not resolved & physical:
    print('Nom local : adresse hors des interfaces physiques connues, conserver l’IP LAN.', flush=True)
except (ValueError, AttributeError):
  report['name_validation'] = {'physical_address_found': None}

command('pare-feu', ['ufw', 'status'], 4)
command('conteneurs', ['docker', 'ps', '--format', '{{.Names}} {{.Status}}'], 6)

opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def http(label, url, kind):
  item = {'check': label, 'url': url}
  try:
    with opener.open(url, timeout=5) as response:
      raw = response.read(1000001)
      if len(raw) > 1000000:
        raise ValueError('Réponse trop grande')
      data = json.loads(raw)
      item['status'] = response.status
    if kind == 'trading':
      source = data.get('data', {})
      item['data'] = {'readOnly': data.get('readOnly'), **{key: source.get(key) for key in ['online', 'dry_run', 'engine_status', 'bot_state', 'stale', 'degraded']}}
    elif kind in ['models', 'tags', 'ps']:
      item['data'] = {'models': [{key: value for key, value in model.items() if key in ['name', 'model', 'size', 'size_vram', 'context_length', 'expires_at']} for model in data.get('models', [])]}
    else:
      item['data'] = {key: value for key, value in data.items() if key in ['ok', 'mode', 'interface', 'rss', 'version', 'notes', 'chunks', 'embedded', 'semantic', 'model', 'updatedAt', 'memories', 'available', 'engine', 'voice']}
  except urllib.error.HTTPError as error:
    item['status'] = error.code
  except (OSError, ValueError, TypeError, AttributeError) as error:
    item['error'] = type(error).__name__
  report['http'].append(item)
  print(label + ' : ' + ('HTTP ' + str(item['status']) if 'status' in item else item.get('error', 'à vérifier')), flush=True)

for base, label in [('http://127.0.0.1:8765', 'local'), ('http://192.168.2.132:8765', 'LAN')]:
  http('sante-' + label, base + '/healthz', 'health')
  http('modeles-' + label, base + '/ia/api/chat/models', 'models')
http('modeles-prives', 'http://127.0.0.1:3210/api/chat/models', 'models')
http('ollama-version', 'http://127.0.0.1:11434/api/version', 'version')
http('ollama-modeles', 'http://127.0.0.1:11434/api/tags', 'tags')
http('ollama-charges', 'http://127.0.0.1:11434/api/ps', 'ps')
http('index', 'http://127.0.0.1:3210/api/knowledge/status', 'index')
http('piper', 'http://127.0.0.1:3210/api/speech/status', 'speech')
http('bot', 'http://127.0.0.1:3210/api/trading/status', 'trading')

try:
  db = sqlite3.connect('file:' + str(home / '.superia/knowledge/knowledge.sqlite') + '?mode=ro', uri=True, timeout=3)
  report['knowledge'] = {'integrity': db.execute('PRAGMA quick_check').fetchone()[0], 'copilot_chunks': db.execute("SELECT COUNT(*) FROM chunks WHERE lower(path) LIKE 'copilot/%'").fetchone()[0], 'notes': db.execute('SELECT COUNT(DISTINCT path) FROM chunks').fetchone()[0], 'chunks': db.execute('SELECT COUNT(*) FROM chunks').fetchone()[0], 'vectors': db.execute('SELECT COUNT(*) FROM chunks WHERE vector IS NOT NULL').fetchone()[0], 'conversations': db.execute('SELECT COUNT(*) FROM conversations').fetchone()[0], 'memories': db.execute('SELECT COUNT(*) FROM memories').fetchone()[0]}
  db.close()
except (OSError, sqlite3.Error) as error:
  report['knowledge'] = {'error': type(error).__name__}
path = root / ('etat-hote-' + stamp + '.json')
with path.open('x', encoding='utf8') as output:
  json.dump(report, output, ensure_ascii=False, indent=2)
path.chmod(0o600)
print('\nRapport privé enregistré : ' + str(path), flush=True)
print('Aucun redémarrage, génération IA, ordre de trading ou changement réseau effectué.', flush=True)
PY
