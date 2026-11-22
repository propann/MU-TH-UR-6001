#!/usr/bin/env python3
"""Diagnostic Windows/Linux de l'entrée Obsidian, sans dépendance externe."""
import argparse
import json
import re
import socket
import sys
import time
import urllib.error
import urllib.parse
import urllib.request


class DiagnosticError(ValueError):
  pass


def endpoint(value):
  url = urllib.parse.urlsplit(value.strip())
  if (url.scheme not in ('http', 'https') or not url.hostname or
      url.username is not None or url.password is not None or url.query or url.fragment or
      url.path not in ('', '/', '/ia', '/ia/')):
    raise DiagnosticError('Adresse attendue : http://ADRESSE_SERVEUR:8765/ia/ sans identifiants.')
  port = url.port or (443 if url.scheme == 'https' else 80)
  if port == 3333:
    raise DiagnosticError('Le port 3333 est ancien ; utiliser le port 8765 et /ia/.')
  return url, port, urllib.parse.urlunsplit((url.scheme, url.netloc, '/ia/', '', ''))


def chat_models(data):
  result = []
  for item in data.get('models', []):
    if not isinstance(item, dict):
      continue
    name = item.get('name', '')
    if (not isinstance(name, str) or not re.fullmatch(r'[a-zA-Z0-9._:/-]{1,180}', name) or
        item.get('allowed') is False or item.get('chatAllowed') is False or item.get('forbidden') is True):
      continue
    if re.search(r'(?:^|/)(?:embeddinggemma|nomic-embed[^:]*|mxbai-embed[^:]*|snowflake-arctic-embed[^:]*|all-minilm|bge-m3)(?::|$)', name, re.I):
      continue
    capabilities = item.get('capabilities', [])
    if 'embedding' in capabilities and 'completion' not in capabilities:
      continue
    if name not in result:
      result.append(name)
  return result


def chat_reply(raw):
  answer, done = '', False
  for line in raw.splitlines():
    if not line.startswith('data:'):
      continue
    event = json.loads(line[5:].strip())
    kind = event.get('type')
    if kind == 'error':
      raise DiagnosticError('Le serveur signale une erreur de génération.')
    if kind == 'truncated':
      raise DiagnosticError('Réponse tronquée : génération à vérifier.')
    if kind == 'reset':
      answer = ''
    elif kind == 'delta':
      answer += str(event.get('text', ''))
    elif kind == 'done':
      done = True
  if not done or not answer.strip():
    raise DiagnosticError('Flux interrompu ou réponse vide : le catalogue seul ne prouve pas le chat.')
  if not re.fullmatch(r'42[.!]?', answer.strip()):
    raise DiagnosticError('Le modèle a répondu, mais le calcul attendu (42) n’est pas confirmé.')


def request(http, url, body=None, timeout=8):
  headers = {'Accept': 'application/json' if body is None else 'text/event-stream'}
  if body is not None:
    headers['Content-Type'] = 'application/json'
  req = urllib.request.Request(url, headers=headers,
                               data=None if body is None else json.dumps(body).encode('utf-8'))
  with http.open(req, timeout=timeout) as response:
    raw = response.read(1_000_001)
    if len(raw) > 1_000_000:
      raise DiagnosticError('Réponse trop volumineuse pour ce diagnostic.')
    return raw.decode('utf-8')


def main(argv=None):
  parser = argparse.ArgumentParser(description=__doc__)
  parser.add_argument('--serveur', default='http://192.168.2.132:8765/ia/')
  parser.add_argument('--generer', action='store_true', help='Tester réellement le chat avec un calcul synthétique.')
  parser.add_argument('--modele', help='Modèle du catalogue à tester ; sinon qwen3:8b ou le premier modèle.')
  args = parser.parse_args(argv)
  stage = 'adresse'
  try:
    url, port, base = endpoint(args.serveur)
    print('Client : ' + sys.platform + ' ; serveur : ' + base, flush=True)
    stage = 'résolution du nom'
    addresses = sorted({item[4][0] for item in socket.getaddrinfo(url.hostname, port, type=socket.SOCK_STREAM)})
    print('OK — résolution : ' + ', '.join(addresses), flush=True)
    stage = 'connexion TCP'
    with socket.create_connection((url.hostname, port), timeout=5):
      pass
    print('OK — port du serveur accessible', flush=True)
    # Les services locaux ne doivent pas passer par le proxy du poste.
    http = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    stage = 'santé du serveur'
    health = json.loads(request(http, urllib.parse.urljoin(base, '/healthz')))
    if health.get('ok') is not True or health.get('mode') != 'obsidian':
      raise DiagnosticError('Ce service n’est pas l’entrée native Obsidian attendue.')
    print('OK — entrée Obsidian', flush=True)
    stage = 'catalogue Ollama'
    models = chat_models(json.loads(request(http, base + 'api/chat/models')))
    if not models:
      raise DiagnosticError('Aucun modèle de conversation autorisé disponible.')
    print('OK — modèles : ' + ', '.join(models), flush=True)
    if args.generer:
      stage = 'génération IA'
      model = args.modele or ('qwen3:8b' if 'qwen3:8b' in models else models[0])
      if model not in models:
        raise DiagnosticError('Le modèle demandé est absent du catalogue autorisé.')
      print('Test de ' + model + ' ; chargement possible, délai réseau maximal 190 s…', flush=True)
      started = time.monotonic()
      raw = request(http, base + 'api/chat?stream=1', {
        'provider': 'ollama', 'model': model, 'temperature': 0, 'maxTokens': 128,
        'think': False, 'vaultContext': False, 'memoryContext': False,
        'messages': [{'role': 'user', 'content': 'Combien font 17 + 25 ? Réponds uniquement avec le nombre.'}],
      }, timeout=190)
      chat_reply(raw)
      print(f'OK — réponse 42 reçue et flux terminé en {time.monotonic() - started:.1f} s', flush=True)
    else:
      print('Génération non testée ; ajouter --generer pour vérifier une réponse réelle.')
    print('À vérifier dans Obsidian : chat, voix, historique et reprise après coupure réseau.')
    return 0
  except (OSError, ValueError, TypeError, AttributeError) as error:
    detail = ('HTTP ' + str(error.code) if isinstance(error, urllib.error.HTTPError) else
              str(error) if isinstance(error, DiagnosticError) else type(error).__name__)
    print(f'ÉCHEC — {stage} : {detail}', file=sys.stderr)
    if isinstance(error, PermissionError):
      print('Cet environnement interdit l’accès réseau demandé ; ce résultat ne prouve pas '
            'une panne du serveur. Relancer depuis le poste Windows réel.', file=sys.stderr)
    elif stage in ('résolution du nom', 'connexion TCP'):
      print('Vérifier l’adresse actuelle du serveur, le même LAN, le VPN et le pare-feu. '
            '127.0.0.1 sur Windows désigne Windows.', file=sys.stderr)
    return 1


if __name__ == '__main__':
  sys.exit(main())
