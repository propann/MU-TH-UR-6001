#!/usr/bin/env bash
# Compare des réponses synthétiques locales, sans note, mémoire ou historique privé.
set -euo pipefail

python3 - "$@" <<'PY'
import json
import re
import sys
import time
import urllib.error
import urllib.request

http = urllib.request.build_opener(urllib.request.ProxyHandler({}))
models = list(dict.fromkeys(sys.argv[1:] or ['qwen3:8b', 'huihui_ai/qwen3.5-abliterated:9b']))
for model in models:
  if not re.fullmatch(r'[a-zA-Z0-9._:/-]{1,180}', model):
    raise SystemExit('Nom de modèle invalide.')


def request(url, body=None, timeout=10):
  headers = {} if body is None else {'Content-Type': 'application/json'}
  req = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(), headers=headers)
  try:
    response = http.open(req, timeout=timeout)
  except urllib.error.HTTPError as error:
    try:
      data = json.loads(error.read(8192))
      detail = str(data.get('error') or error.reason)[:600]
    except (ValueError, AttributeError):
      detail = str(error.reason)
    raise ValueError(f'HTTP {error.code} : {detail}') from error
  with response:
    content = response.read(1_000_001)
    if len(content) > 1_000_000:
      raise ValueError('Réponse trop volumineuse pour ce diagnostic.')
    return content.decode('utf-8')


def normalized(text):
  return re.sub(r'[^\w]+', ' ', text, flags=re.UNICODE).strip().upper()


try:
  installed = json.loads(request('http://127.0.0.1:11434/api/tags'))
  available = {item.get('name') for item in installed.get('models', [])}
  json.loads(request('http://127.0.0.1:3210/healthz'))
  entry = json.loads(request('http://127.0.0.1:8765/healthz'))
  if entry.get('mode') != 'obsidian':
    raise ValueError('L’entrée native Obsidian ne répond pas comme prévu.')
except (OSError, ValueError) as error:
  print('Diagnostic interrompu avant toute génération :', str(error), flush=True)
  raise SystemExit(1)

probes = [('Réponds uniquement : TEST IA OK', 'TEST IA OK'),
          ('Combien font 17 + 25 ? Réponds uniquement avec le nombre.', '42')]
failures = 0
print('Tests locaux sans notes, sans mémoire et sans historique. Aucun réglage de modèle modifié.', flush=True)
for model in models:
  if model not in available:
    print('\nMODÈLE ABSENT : ' + model, flush=True)
    failures += 1
    continue
  print('\nMODÈLE : ' + model, flush=True)
  for index, (question, expected) in enumerate(probes, 1):
    for path in ['Ollama direct', 'Super IA']:
      print(f'  Test {index} · {path}…', flush=True)
      start = time.monotonic()
      try:
        if path == 'Ollama direct':
          body = {'model': model, 'messages': [{'role': 'user', 'content': question}], 'stream': False,
                  'think': False, 'options': {'temperature': 0, 'num_predict': 128, 'num_ctx': 8192,
                                            'top_k': 20, 'top_p': 0.8, 'min_p': 0}}
          data = json.loads(request('http://127.0.0.1:11434/api/chat', body, 190))
          answer = str((data.get('message') or {}).get('content') or '').strip()
          reason = str(data.get('done_reason') or '')
          thinking_size = len(str((data.get('message') or {}).get('thinking') or ''))
          load = round(float(data.get('load_duration') or 0) / 1e9, 2)
          details = f'chargement {load}s · raison={reason} · taille raisonnement={thinking_size}'
          events = []
        else:
          body = {'provider': 'ollama', 'model': model, 'temperature': 0, 'maxTokens': 128, 'think': False,
                  'vaultContext': False, 'memoryContext': False, 'messages': [{'role': 'user', 'content': question}]}
          raw = request('http://127.0.0.1:3210/api/chat?stream=1', body, 190)
          events = [json.loads(line[5:].strip()) for line in raw.splitlines() if line.startswith('data:')]
          errors = [str(event.get('error')) for event in events if event.get('type') == 'error']
          if errors:
            raise ValueError('; '.join(errors))
          answer = ''
          for event in events:
            if event.get('type') == 'reset':
              answer = ''
            elif event.get('type') == 'delta':
              answer += str(event.get('text') or '')
          answer = answer.strip()
          tool_names = [str(event.get('name')) for event in events if event.get('type') == 'tool']
          details = 'outils : ' + (', '.join(tool_names) or 'aucun')
          if any(event.get('type') == 'truncated' for event in events):
            details += ' · réponse tronquée'
        elapsed = round(time.monotonic() - start, 2)
        ok = normalized(answer) == normalized(expected)
        failures += not ok
        print(f'    {"OK" if ok else "À VÉRIFIER"} · {elapsed}s · {details}', flush=True)
        print('    Réponse : ' + (json.dumps(answer[:400], ensure_ascii=False) if answer else '(vide)'), flush=True)
      except (OSError, ValueError, TypeError) as error:
        failures += 1
        print(f'    ÉCHEC après {round(time.monotonic()-start,2)}s : {error}', flush=True)
  try:
    runtime = json.loads(request('http://127.0.0.1:11434/api/ps'))
    for running in runtime.get('models', []):
      total = float(running.get('size') or 0) / 1024**3
      gpu = float(running.get('size_vram') or 0) / 1024**3
      print(f'  En mémoire : {running.get("name")} · {gpu:.2f} Gio GPU / {total:.2f} Gio total', flush=True)
  except (OSError, ValueError, TypeError):
    print('  Placement mémoire non disponible.', flush=True)
print(f'\nTests en échec ou à vérifier : {failures}. Ce test court ne mesure pas toute la qualité du modèle.', flush=True)
print('Les noms de modèles et les réponses imprimées concernent uniquement les questions synthétiques ci-dessus.', flush=True)
sys.exit(1 if failures else 0)
PY
