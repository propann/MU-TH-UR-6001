#!/usr/bin/env bash
# Contrôle local des raccordements ; aucun identifiant lu et aucune écriture.
set -euo pipefail

python3 - <<'PY'
import json
import sys
import urllib.error
import urllib.request

failures = []
local_http = urllib.request.build_opener(urllib.request.ProxyHandler({}))

def read(label, url, check, timeout=4):
  try:
    with local_http.open(url, timeout=timeout) as response:
      payload = json.loads(response.read(1_000_000))
    message = check(payload)
    print(f"OK — {label} : {message}")
  except (OSError, ValueError, KeyError, TypeError, AssertionError) as error:
    failures.append(label)
    detail = f"HTTP {error.code}" if isinstance(error, urllib.error.HTTPError) else type(error).__name__
    print(f"À vérifier — {label} : {detail}")

def gateway(data):
  assert data.get('ok') is True and data.get('mode') == 'obsidian'
  return 'entrée native Super IA'

def models(data):
  assert isinstance(data.get('models'), list) and data['models']
  return f"{len(data['models'])} modèle(s) disponible(s)"

def trading(data):
  assert data.get('readOnly') is True
  bot = data['data']
  assert bot.get('online') is True
  assert bot.get('stale') is not True and bot.get('degraded') is not True
  mode = 'simulation' if bot.get('dry_run') is True else 'mode réel déclaré' if bot.get('dry_run') is False else 'mode non confirmé'
  state = str(bot.get('engine_status') or bot.get('bot_state') or 'état moteur non confirmé')[:80]
  return f"API Quant Core joignable · {state} · {mode}"

read('Passerelle Obsidian', 'http://127.0.0.1:8765/healthz', gateway)
read('Entrée Obsidian sans code', 'http://127.0.0.1:8765/ia/api/chat/models', models, 8)
read('Super IA et Ollama', 'http://127.0.0.1:3210/api/chat/models', models)
read('Suivi du bot', 'http://127.0.0.1:3210/api/trading/status', trading, 16)
print('Ce contrôle local ne valide pas l’accès depuis un autre ordinateur.')
sys.exit(1 if failures else 0)
PY
