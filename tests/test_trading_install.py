"""Installation sur des coffres temporaires et refus des conflits utilisateur."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('trading_install', ROOT / 'scripts/installer-plugin-trading.py')
INSTALLER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(INSTALLER)


class TradingInstallTests(unittest.TestCase):
  def setUp(self):
    temporary = tempfile.TemporaryDirectory()
    self.addCleanup(temporary.cleanup)
    self.root = Path(temporary.name)
    self.vault = self.root / 'coffre'
    self.obsidian = self.vault / '.obsidian'
    (self.obsidian / 'plugins/superia-bridge').mkdir(parents=True)
    self.ia = self.obsidian / 'plugins/superia-bridge/main.js'
    self.ia.write_text('// plugin IA à conserver')
    self.active = self.obsidian / 'community-plugins.json'
    self.active.write_text('["superia-bridge", "rss-dashboard"]\n')
    self.backups = self.root / 'backups'

  def test_existing_vault_activated_without_touching_ia_or_notes(self):
    (self.vault / 'Note.md').write_text('note existante')
    result = INSTALLER.install(self.vault, self.backups, activate=True)
    self.assertEqual(json.loads(self.active.read_text()), ['superia-bridge', 'rss-dashboard', 'quant-trading'])
    self.assertEqual(self.ia.read_text(), '// plugin IA à conserver')
    self.assertEqual((self.vault / 'Note.md').read_text(), 'note existante')
    self.assertEqual((Path(result['backup']) / 'community-plugins.json').read_text(), '["superia-bridge", "rss-dashboard"]\n')
    self.assertFalse((Path(result['target']) / 'data.json').exists())

  def test_repeat_and_connect_preserve_preferences_and_do_not_duplicate_activation(self):
    result = INSTALLER.install(self.vault, self.backups, activate=True)
    target = Path(result['target'])
    data = target / 'data.json'
    data.write_text('{"preference_utilisateur":true}')
    INSTALLER.install(self.vault, self.backups, 'http://192.168.2.132:8766', True)
    INSTALLER.install(self.vault, self.backups, 'http://192.168.2.132:8766/', True)
    self.assertEqual(json.loads(self.active.read_text()).count('quant-trading'), 1)
    self.assertEqual(json.loads(data.read_text()), {'preference_utilisateur': True, 'endpoint': 'http://192.168.2.132:8766/'})

  def test_unknown_existing_plugin_is_not_overwritten(self):
    result = INSTALLER.install(self.vault, self.backups)
    path = Path(result['target']) / 'main.js'
    path.write_text('// modification utilisateur')
    with self.assertRaisesRegex(ValueError, 'aucun fichier remplacé'):
      INSTALLER.install(self.vault, self.backups, activate=True)
    self.assertEqual(path.read_text(), '// modification utilisateur')
    self.assertNotIn('quant-trading', json.loads(self.active.read_text()))

  def test_known_100_upgrade_preserves_preferences_and_backs_up_sources(self):
    result = INSTALLER.install(self.vault, self.backups)
    target = Path(result['target'])
    for name in ('styles.css', 'manifest.json'):
      (target / name).write_bytes((ROOT / 'tests/fixtures/quant-trading-1.0.0' / name).read_bytes())
    (target / 'data.json').write_text('{"endpoint":"http://127.0.0.1:8766/","custom":true}')
    migrated = INSTALLER.install(self.vault, self.backups)
    self.assertEqual(json.loads((target / 'manifest.json').read_text())['version'], '1.0.1')
    self.assertTrue(json.loads((target / 'data.json').read_text())['custom'])
    self.assertEqual(json.loads((Path(migrated['backup']) / 'manifest.json').read_text())['version'], '1.0.0')

  def test_bad_activation_file_rejected_before_plugin_creation(self):
    self.active.write_text('{"invalide":true}')
    with self.assertRaises(ValueError):
      INSTALLER.install(self.vault, self.backups, activate=True)
    self.assertFalse((self.obsidian / 'plugins/quant-trading').exists())

  def test_credentials_and_symlinks_rejected(self):
    for endpoint in ['file:///tmp/index.html', 'http://user:secret@localhost:8766/', 'http://localhost:8766/?token=secret']:
      with self.assertRaises(ValueError):
        INSTALLER.install(self.vault, self.backups, endpoint, True)
    (self.obsidian / 'plugins/quant-trading').symlink_to(self.root, target_is_directory=True)
    with self.assertRaises(ValueError):
      INSTALLER.install(self.vault, self.backups, activate=True)

  def test_concurrent_edit_is_preserved(self):
    previous = self.active.read_bytes()
    self.active.write_text('["autre-client"]')
    with self.assertRaisesRegex(ValueError, 'Modification concurrente'):
      INSTALLER.replace_checked(self.active, previous, b'[]')
    self.assertEqual(self.active.read_text(), '["autre-client"]')
