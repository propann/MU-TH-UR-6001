"""Migration des fichiers et retour arrière, avec services et HTTP simulés."""
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]
NODE = shutil.which('node') or shutil.which('nodejs')
if not NODE:
    raise RuntimeError("Node.js introuvable dans le PATH (ni 'node' ni 'nodejs').")


class MigrationTests(unittest.TestCase):
    def scenario(self, fail_restart=False):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        root = Path(temporary.name)
        host = root/'poste'
        project = host/'Projets/Azoth-Ultime'
        (project/'scripts').mkdir(parents=True)
        shutil.copytree(PROJECT/'config', project/'config')
        script = project/'scripts/activer-obsidian.sh'
        script.write_text((PROJECT/'scripts/activer-obsidian.sh').read_text().replace('/home/azoth', str(host)))
        units = host/'.config/systemd/user'
        units.mkdir(parents=True)
        for name in ['azoth-vault.service','superia-web.service','azoth.target','superia-local.target','veille-azoth.service']:
            (units/name).write_text('original '+name+'\n')
        for name in ['veille-azoth.service.d/superia-local.conf','superia-web.service.d/obsidian-memory.conf']:
            (units/name).parent.mkdir(parents=True, exist_ok=True)
            (units/name).write_text('ancienne surcharge\n')
        old_env = host/'.config/azoth/veille-azoth.env'
        old_env.parent.mkdir(parents=True)
        old_env.write_text('ancienne configuration de test\n')
        token = host/'.superia/web/access.token'
        token.parent.mkdir(parents=True)
        token.write_text('ancien jeton de test\n')
        legacy = host/'serveur-local/sources/veille-azoth'
        legacy.mkdir(parents=True)
        subprocess.run(['git','init','-q',str(legacy)],check=True)
        (legacy/'travail-non-commite.txt').write_text('travail à conserver')
        ai = host/'serveur-local/worktrees/super-ia-obsidian-memory'
        (ai/'dist/web').mkdir(parents=True)
        (ai/'dist/web/auth.js').write_text('ancienne sortie compilée\n')
        node = host/'.local/bin/node'
        node.parent.mkdir(parents=True)
        node.write_text('#!/usr/bin/env bash\nif [[ "${1:-}" == --input-type=module ]]; then exec '+NODE+' "$@"; fi\nexit 0\n')
        node.chmod(0o700)
        commands = root/'commands'
        commands.mkdir()
        state = root/'state'
        state.mkdir()
        (state/'enabled').touch()
        (state/'active').touch()
        if fail_restart:
            (state/'fail-restart').touch()
        systemctl = commands/'systemctl'
        systemctl.write_text('''#!/usr/bin/env bash
set -eu
state="$MIGRATION_FIXTURE"
printf '%s\n' "$*" >> "$state/log"
shift
case "$1" in
  is-enabled) test -f "$state/enabled" ;;
  is-active) test -f "$state/active" ;;
  disable) rm -f "$state/enabled" "$state/active" ;;
  enable) touch "$state/enabled" ;;
  start) if [[ "$2" == veille-azoth.service ]]; then touch "$state/active"; fi ;;
  restart) if [[ -f "$state/fail-restart" ]]; then rm "$state/fail-restart"; exit 1; fi ;;
  *) exit 0 ;;
esac
''')
        curl = commands/'curl'
        curl.write_text('''#!/usr/bin/env bash
case "${!#}" in
  */healthz) printf '{"ok":true,"mode":"obsidian"}' ;;
  */api/chat/models) printf '{"models":[]}' ;;
  */api/trading/status) printf '{"readOnly":true,"data":{"online":false}}' ;;
  *) exit 1 ;;
esac
''')
        for command in [systemctl, curl]:
            command.chmod(0o700)
        env = {**os.environ, 'PATH': str(commands)+':'+os.environ['PATH'], 'MIGRATION_FIXTURE': str(state)}
        result = subprocess.run(['bash', str(script)], capture_output=True, text=True, env=env, timeout=20)
        return host, units, old_env, token, script, state, env, result

    def test_activate_then_rollback_without_touching_mounts_or_bot(self):
        host, units, old_env, token, script, state, env, result = self.scenario()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('--obsidian-port 8765', (units/'superia-web.service').read_text())
        self.assertNotIn('veille-azoth', (units/'azoth.target').read_text())
        self.assertFalse((units/'veille-azoth.service').exists())
        self.assertFalse((units/'veille-azoth.service.d').exists())
        self.assertFalse((host/'serveur-local/sources/veille-azoth').exists())
        self.assertFalse(old_env.exists())
        self.assertFalse(token.exists())
        self.assertFalse((host/'serveur-local/worktrees/super-ia-obsidian-memory/dist/web/auth.js').exists())
        log = (state/'log').read_text()
        self.assertNotIn('restart azoth-vault', log)
        self.assertNotIn('restart ollama', log)
        self.assertNotIn('azoth-quant', log)
        backup = next((host/'.superia/deployments').glob('obsidian-natif-*'))
        self.assertEqual((backup/'retired/veille-azoth-source/travail-non-commite.txt').read_text(),'travail à conserver')
        repeated = subprocess.run(['bash',str(script)],env=env,capture_output=True,text=True,timeout=20)
        self.assertEqual(repeated.returncode,0,repeated.stderr)
        self.assertFalse((units/'veille-azoth.service').exists())
        rollback = subprocess.run(['bash', str(script), 'rollback', str(backup)], env=env, capture_output=True, text=True, timeout=10)
        self.assertEqual(rollback.returncode, 0, rollback.stderr)
        self.assertEqual((units/'superia-web.service').read_text(), 'original superia-web.service\n')
        self.assertEqual((units/'veille-azoth.service').read_text(), 'original veille-azoth.service\n')
        self.assertEqual((host/'serveur-local/sources/veille-azoth/travail-non-commite.txt').read_text(),'travail à conserver')
        self.assertTrue(old_env.exists())
        self.assertTrue(token.exists())
        self.assertTrue((state/'enabled').exists())
        self.assertTrue((state/'active').exists())

    def test_failed_restart_restores_previous_files_and_service(self):
        host, units, old_env, token, script, state, env, result = self.scenario(fail_restart=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual((units/'superia-web.service').read_text(), 'original superia-web.service\n')
        self.assertEqual((units/'veille-azoth.service.d/superia-local.conf').read_text(), 'ancienne surcharge\n')
        self.assertTrue(old_env.exists())
        self.assertTrue(token.exists())
        self.assertTrue((state/'active').exists())
        backup = next((host/'.superia/deployments').glob('obsidian-natif-*'))
        self.assertTrue((backup/'rollback-complete').exists())
