"""Détection d'adresse sans accès au coffre ni au réseau réel."""
import importlib.util
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch

SPEC = importlib.util.spec_from_file_location('trading_address', Path(__file__).resolve().parents[1] / 'scripts/determiner-adresse-trading.py')
ADDRESS = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(ADDRESS)


class AddressTests(unittest.TestCase):
  def test_route_local_source_and_local_ownership_checked(self):
    route = subprocess.CompletedProcess([], 0, '[{"prefsrc":"192.168.2.132"}]', '')
    with patch.object(ADDRESS.subprocess, 'run', return_value=route) as command, \
         patch.object(ADDRESS.socket, 'socket') as factory:
      self.assertEqual(ADDRESS.determine(), '192.168.2.132')
      self.assertEqual(command.call_args.kwargs['timeout'], 5)
      factory.return_value.__enter__.return_value.bind.assert_called_once_with(('192.168.2.132', 0))

  def test_explicit_address_avoids_route_lookup(self):
    with patch.object(ADDRESS.subprocess, 'run') as command, patch.object(ADDRESS.socket, 'socket'):
      self.assertEqual(ADDRESS.determine('10.1.2.3'), '10.1.2.3')
      command.assert_not_called()

  def test_public_loopback_multicast_unspecified_and_metadata_refused(self):
    for address in ['8.8.8.8', '127.0.0.1', '0.0.0.0', '169.254.169.254', '224.0.0.1', '100.64.0.1', '::1']:
      with self.subTest(address=address), self.assertRaises(ValueError):
        ADDRESS.determine(address)

  def test_foreign_address_cannot_be_used_to_publish_service(self):
    with patch.object(ADDRESS.socket, 'socket') as factory:
      factory.return_value.__enter__.return_value.bind.side_effect = OSError('Adresse non locale')
      with self.assertRaises(OSError):
        ADDRESS.determine('192.168.2.99')
