import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from scripts import configurer_acces_bot as access


class BotAccessFlowTests(unittest.TestCase):
    def exercise(self, broken=False):
        with tempfile.TemporaryDirectory() as directory:
            home=Path(directory);env=home/'private.env';compose=home/'compose.json'
            old='FREQTRADE_USERNAME=previous\nFREQTRADE_PASSWORD=previous-test\nHYPERLIQUID_API_PRIVATE_KEY=preserved-test\n'
            env.write_text(old);env.chmod(0o600);compose.write_text('{}')
            before={'dry_run':True,'exchange':'hyperliquid','state':'running','max_open_trades':3,'open_trades':0}
            calls=[];activations=[];verified=[]
            password='mot-de-passe-test-123'
            def command(args,payload=None,timeout=45):
                calls.append(args);self.assertNotIn(password,' '.join(args))
                if args[1]=='exec':
                    if args[-1]!=access.RPC:
                        verified.append(json.loads(payload))
                        self.assertEqual(verified[-1]['FREQTRADE__API_SERVER__PASSWORD'],password)
                        if broken:raise RuntimeError('échec simulé')
                    return json.dumps(before)
                if args[1]=='inspect':
                    if 'Labels' in args[3]:return json.dumps({'com.docker.compose.project':'freqtrade','com.docker.compose.project.config_files':str(compose)})
                    return 'sha256:existing-image'
                if args[1]=='ps':return 'engine-id freqtrade-engine\nconsole-id trading-terminal\n'
                if 'config' in args:
                    if '--profile' not in args or args[args.index('--profile')+1]!='trading-engine':
                        return json.dumps({'services':{}})
                    return json.dumps({'services':{'freqtrade-engine':{'environment':{'FREQTRADE__API_SERVER__USERNAME':'azoth','FREQTRADE__API_SERVER__PASSWORD':password}}}})
                if 'up' in args:
                    self.assertIn('--no-deps',args);self.assertIn('--no-build',args)
                    self.assertEqual(args[-2:],['freqtrade-engine','trading-terminal'])
                    activations.append(env.read_text());return ''
                raise AssertionError('Commande inattendue')
            with patch('sys.argv',['configurer_acces_bot.py','--env-file',str(env)]), patch.object(access.Path,'home',return_value=home), patch.object(access,'command',side_effect=command), patch('builtins.input',return_value='azoth'), patch.object(access.getpass,'getpass',side_effect=[password,password]), patch.object(access.time,'sleep'), contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
                if broken:
                    with self.assertRaisesRegex(RuntimeError,'non validé'):access.main()
                    self.assertEqual(env.read_text(),old)
                    self.assertEqual(len(activations),2)
                else:
                    self.assertEqual(access.main(),0)
                    self.assertEqual(len(activations),1)
                    self.assertIn('HYPERLIQUID_API_PRIVATE_KEY=preserved-test',env.read_text())
                    self.assertEqual(env.stat().st_mode & 0o777,0o600)
                self.assertTrue(verified)

    def test_new_access_preserves_mode_and_hyperliquid_settings(self):
        self.exercise()

    def test_failed_login_restores_previous_environment(self):
        self.exercise(broken=True)
