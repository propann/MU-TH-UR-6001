#!/usr/bin/env python3
"""Installer Quant Trading dans le coffre demandé, sans toucher au plugin IA."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import sys
import uuid
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'components/super-ia/integrations/obsidian/quant-trading'
FILES = ('main.js', 'manifest.json', 'styles.css')
# Version 1.0.0 inspectée : autorise sa migration sans accepter les modifications inconnues.
PREVIOUS_HASHES = {'main.js': '7a83f1a9ced033c5b0e6451bfdf44aa192a0db23a862a1151866835b84eccd75', 'manifest.json': '44cf3bc391dd354133343619ea3a44c1fb641ba0c4c013563f82a5f9b1bbb6fe', 'styles.css': '44b4536ca0849625a4d809d52cb558806411098c56fdb9cfa068632dc7037e4c'}


def ordinary(path):
  if path.is_symlink() or not path.is_file():
    raise ValueError('Fichier ordinaire attendu : ' + str(path))
  return path.read_bytes()


def snapshot(path):
  return ordinary(path) if path.exists() or path.is_symlink() else None


def replace_checked(path, previous, content):
  if snapshot(path) != previous:
    raise ValueError('Modification concurrente : ' + str(path))
  temporary = path.with_name('.' + path.name + '.' + uuid.uuid4().hex + '.tmp')
  try:
    with temporary.open('xb') as handle:
      os.chmod(temporary, 0o600)
      handle.write(content)
    if snapshot(path) != previous:
      raise ValueError('Conflit pendant la préparation : ' + str(path))
    os.replace(temporary, path)
    if ordinary(path) != content:
      raise ValueError('Vérification de lecture échouée : ' + str(path))
  finally:
    temporary.unlink(missing_ok=True)


def install(vault, backup_root, endpoint=None, activate=False):
  vault = Path(vault).resolve(strict=True)
  obsidian = vault / '.obsidian'
  plugins = obsidian / 'plugins'
  if not obsidian.is_dir() or not plugins.is_dir() or plugins.is_symlink():
    raise ValueError('Coffre Obsidian existant attendu, avec son dossier plugins.')
  if endpoint is not None:
    url = urlsplit(endpoint)
    _ = url.port
    if (url.scheme not in ('http', 'https') or not url.hostname or url.username is not None or
        url.password is not None or url.query or url.fragment or url.path not in ('', '/')):
      raise ValueError('Adresse racine HTTP(S) attendue, sans identifiants.')
    endpoint = url.geturl().rstrip('/') + '/'
  source = {name: ordinary(SOURCE / name) for name in FILES}
  if json.loads(source['manifest.json'])['id'] != 'quant-trading':
    raise ValueError('Identifiant du plugin source inattendu.')
  target = plugins / 'quant-trading'
  exists = target.exists()
  if target.is_symlink() or (exists and not target.is_dir()):
    raise ValueError('Dossier de plugin ordinaire attendu.')
  previous = {name: ordinary(target / name) for name in FILES} if exists else {}
  if exists:
    for name, content in source.items():
      if previous[name] != content and hashlib.sha256(previous[name]).hexdigest() != PREVIOUS_HASHES[name]:
        raise ValueError('Plugin existant différent : aucun fichier remplacé (' + name + ').')
  active_file = obsidian / 'community-plugins.json'
  active_before = snapshot(active_file)
  active = json.loads(active_before) if active_before is not None else []
  if not isinstance(active, list) or not all(isinstance(item, str) for item in active):
    raise ValueError('Liste de plugins active invalide : aucun fichier remplacé.')
  data_file = target / 'data.json'
  data_before = snapshot(data_file) if exists else None
  data = json.loads(data_before) if data_before is not None else {}
  if not isinstance(data, dict):
    raise ValueError('Préférences existantes invalides : aucun fichier remplacé.')
  backup = Path(backup_root) / ('quant-trading-' + uuid.uuid4().hex)
  backup.mkdir(parents=True, mode=0o700)
  for name, content in [('community-plugins.json', active_before), ('data.json', data_before)]:
    if content is not None:
      path = backup / name
      path.write_bytes(content)
      path.chmod(0o600)
  for name, content in previous.items():
    (backup / name).write_bytes(content)
    (backup / name).chmod(0o600)
  stage = plugins / ('.quant-trading-install-' + uuid.uuid4().hex)
  try:
    if not exists:
      stage.mkdir(mode=0o755)
      for name, content in source.items():
        (stage / name).write_bytes(content)
      if target.exists():
        raise ValueError('Le plugin a été créé sur un autre client : arrêt.')
      stage.rename(target)
    if exists:
      if any(ordinary(target / name) != previous[name] for name in FILES):
        raise ValueError('Modification concurrente du plugin : arrêt.')
      for name, content in source.items():
        if previous[name] != content:
          replace_checked(target / name, previous[name], content)
    for name, content in source.items():
      if ordinary(target / name) != content:
        raise ValueError('Installation du plugin non confirmée : ' + name)
    if endpoint is not None and data.get('endpoint') != endpoint:
      data['endpoint'] = endpoint
      replace_checked(data_file, data_before, (json.dumps(data, ensure_ascii=False, indent=2) + '\n').encode())
    if activate and 'quant-trading' not in active:
      replace_checked(active_file, active_before, (json.dumps(active + ['quant-trading'], ensure_ascii=False, indent=2) + '\n').encode())
    return {'target': str(target), 'backup': str(backup), 'activated': activate or 'quant-trading' in active,
            'sha256': {name: hashlib.sha256(content).hexdigest() for name, content in source.items()}}
  finally:
    if stage.exists():
      shutil.rmtree(stage)


def main():
  parser = argparse.ArgumentParser(description=__doc__)
  parser.add_argument('--vault', default='/home/azoth/GoogleDrive/SuperIA-Vault')
  parser.add_argument('--backup-root', default='/home/azoth/.superia/obsidian-installations')
  parser.add_argument('--endpoint')
  parser.add_argument('--activate', action='store_true')
  args = parser.parse_args()
  try:
    result = install(args.vault, args.backup_root, args.endpoint, args.activate)
    print('Quant Trading installé et relu : ' + result['target'])
    print('Sauvegarde locale : ' + result['backup'])
    print('Activation enregistrée.' if result['activated'] else 'Activation non demandée.')
    print('Laisser Drive synchroniser puis recharger Obsidian. Aucun service ni plugin IA modifié.')
  except (OSError, ValueError, KeyError) as error:
    print('Installation interrompue : ' + str(error), file=sys.stderr)
    return 1
  return 0


if __name__ == '__main__':
  sys.exit(main())
