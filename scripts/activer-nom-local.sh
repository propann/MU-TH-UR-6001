#!/usr/bin/env bash
# Rend disponible le nom mDNS existant, puis vérifie son adresse et la passerelle.
set -euo pipefail

for executable in systemctl avahi-resolve-host-name ip python3; do
  if ! command -v "$executable" >/dev/null 2>&1; then
    printf 'Commande manquante : %s. Arrêt sans modification.\n' "$executable" >&2
    exit 1
  fi
done
if ! systemctl show-environment >/dev/null 2>&1; then
  printf 'Bus système inaccessible ici : lancer ce script dans le terminal du poste Azoth.\n' >&2
  exit 1
fi
if [[ "$(< /etc/hostname)" != pop-os ]]; then
  printf 'Le nom du poste n’est pas pop-os. Arrêt sans renommage automatique.\n' >&2
  exit 1
fi
if ! systemctl is-enabled --quiet avahi-daemon.service || ! systemctl is-active --quiet avahi-daemon.service; then
  printf 'Activation du service mDNS Avahi déjà installé ; sudo peut demander le mot de passe local.\n'
  sudo systemctl enable --now avahi-daemon.service
fi

python3 - <<'PY'
import ipaddress
import json
import subprocess
import sys
import urllib.request

try:
  resolved = subprocess.run(['avahi-resolve-host-name', '-4', 'pop-os.local'], capture_output=True, text=True, timeout=10, check=True)
  address = str(ipaddress.IPv4Address(resolved.stdout.strip().split()[-1]))
  interfaces = json.loads(subprocess.run(['ip', '-j', '-4', 'address', 'show'], capture_output=True, text=True, timeout=4, check=True).stdout)
  expected = {entry['local'] for interface in interfaces if interface.get('ifname') in {'wlp7s0', 'enp6s0'} for entry in interface.get('addr_info', []) if entry.get('scope') == 'global'}
  if address not in expected:
    raise ValueError('pop-os.local ne correspond pas à une adresse Wi-Fi/Ethernet de ce poste ; vérifier un éventuel conflit de nom')
  print(f'Nom local vérifié sur le serveur : pop-os.local → {address}')
  opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
  with opener.open('http://pop-os.local:8765/healthz', timeout=6) as response:
    health = json.loads(response.read(8192))
  if health.get('ok') is not True or health.get('mode') != 'obsidian':
    raise ValueError('l’entrée Obsidian native n’est pas confirmée sur le port 8765')
  print('Passerelle Obsidian accessible par le nom local.')
except (OSError, ValueError, IndexError, KeyError, TypeError, subprocess.SubprocessError) as error:
  print(f'À vérifier : {error}', file=sys.stderr)
  sys.exit(1)
print('Depuis l’autre ordinateur, sur le même réseau : http://pop-os.local:8765/ia/')
print('Après un test réussi depuis chaque client, dans les paramètres du plugin SuperIA Bridge : adresse http://pop-os.local:8765/ia/')
print('Cette vérification serveur ne prouve pas encore la résolution mDNS sur l’autre ordinateur.')
PY
