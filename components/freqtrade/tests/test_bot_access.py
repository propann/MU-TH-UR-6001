import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from scripts.configurer_acces_bot import update_env, replace_checked, rendered_matches, validate_password


class BotAccessTests(unittest.TestCase):
    def test_refuses_passwords_that_basic_auth_cannot_decode(self):
        with self.assertRaisesRegex(ValueError,'sans accents'):
            validate_password('mot-de-passe-é-test','mot-de-passe-é-test')
        with self.assertRaises(ValueError):
            validate_password(' ' * 12,' ' * 12)
        validate_password('test-$12','test-$12')
        with self.assertRaises(ValueError):
            validate_password('test-12','test-12')

    def test_updates_only_target_values_and_removes_duplicate_definitions(self):
        previous = '# privé\nFREQTRADE_USERNAME=old\nFREQTRADE_PASSWORD=old\nFREQTRADE_USERNAME=duplicate\nHYPERLIQUID_API_PRIVATE_KEY=preserved-test\n'
        result = update_env(previous, {'FREQTRADE_USERNAME':'azoth','FREQTRADE_PASSWORD':'passe-test-12345'})
        self.assertEqual(result.count('FREQTRADE_USERNAME='),1)
        self.assertIn('HYPERLIQUID_API_PRIVATE_KEY=preserved-test\n',result)
        self.assertIn('FREQTRADE_PASSWORD="passe-test-12345"',result)

    def test_concurrent_private_edit_is_preserved(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'private.env';path.write_text('changed')
            with self.assertRaisesRegex(ValueError,'concurrente'):
                replace_checked(path,'previous','candidate')
            self.assertEqual(path.read_text(),'changed')

    @unittest.skipUnless(shutil.which('docker'),'Client Docker absent')
    def test_compose_parses_passwords_literally_without_a_docker_daemon(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);env=root/'test.env';compose=root/'compose.json'
            compose.write_text(json.dumps({'services':{'example':{'image':'alpine:3','environment':{'VALUE':'${VALUE}'}}}}))
            for value in ['simple-test-password', 'mot $DOLLAR ${secret} # test', 'mot $$double $$$triple', 'apostrophe\' et "guillemets"', 'antislash\\final\\', 'accent-é-漢字']:
                env.write_text(update_env('',{'VALUE':value}))
                result=subprocess.run(['docker','compose','--env-file',str(env),'-f',str(compose),'config','--format','json'],capture_output=True,text=True)
                self.assertEqual(result.returncode,0,'Échec de la validation Compose des valeurs de test')
                self.assertTrue(rendered_matches(json.loads(result.stdout)['services']['example']['environment']['VALUE'],value))
                environment=subprocess.run(['docker','compose','--env-file',str(env),'-f',str(compose),'config','--environment'],capture_output=True,text=True,check=True)
                self.assertIn('VALUE='+value,environment.stdout.splitlines())

    @unittest.skipUnless(shutil.which('docker'),'Client Docker absent')
    def test_compose_engine_profile_must_be_enabled_during_validation(self):
        with tempfile.TemporaryDirectory() as directory:
            source=Path(directory)/'compose.json'
            source.write_text(json.dumps({'services':{'freqtrade-engine':{'image':'alpine:3','profiles':['trading-engine']}}}))
            def services(extra):
                result=subprocess.run(['docker','compose',*extra,'-f',str(source),'config','--format','json'],capture_output=True,text=True,check=True)
                return json.loads(result.stdout)['services']
            self.assertNotIn('freqtrade-engine',services([]))
            self.assertIn('freqtrade-engine',services(['--profile','trading-engine']))
