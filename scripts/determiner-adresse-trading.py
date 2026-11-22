#!/usr/bin/env python3
"""Déterminer l'IPv4 LAN locale sans dépendre du coffre Drive ni du serveur IA."""
import argparse
import ipaddress
import json
import os
import socket
import subprocess
import sys


def determine(address=None):
  if not address:
    # Interroge la table de routage locale ; aucun paquet n'est envoyé à Internet.
    route = subprocess.run(['ip', '-j', '-4', 'route', 'get', '1.1.1.1'],
                           capture_output=True, text=True, check=True, timeout=5)
    rows = json.loads(route.stdout)
    address = rows[0].get('prefsrc') or rows[0].get('src')
  parsed = ipaddress.IPv4Address(address)
  lan_ranges = ('10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16')
  if not any(parsed in ipaddress.IPv4Network(network) for network in lan_ranges):
    raise ValueError('Adresse IPv4 privée du LAN attendue.')
  with socket.socket() as probe:
    probe.bind((str(parsed), 0))
  return str(parsed)


def main():
  parser = argparse.ArgumentParser(description=__doc__)
  parser.add_argument('--address', default=os.environ.get('AZOTH_TRADING_BIND_ADDRESS'))
  args = parser.parse_args()
  try:
    print(determine(args.address))
  except (OSError, ValueError, IndexError, KeyError, TypeError, subprocess.SubprocessError):
    print('Adresse LAN locale non confirmée. Définir AZOTH_TRADING_BIND_ADDRESS avec une IPv4 '
          'privée appartenant à ce serveur.', file=sys.stderr)
    return 1
  return 0


if __name__ == '__main__':
  sys.exit(main())
