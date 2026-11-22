import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from scripts import raccorder_hyperliquid as connector


class ConnectionFlowTests(unittest.TestCase):
    def run_flow(self, apply=False, broken=False, collateral=50):
        self.commands, self.installed, self.activations = [], [], []
        active = False
        key = "0x" + "2" * 64
        before = {"dry_run":True,"exchange":"binance","state":"running","max_open_trades":3,"open_trades":0}
        def run(args, **kwargs):
            nonlocal active
            self.commands.append(args)
            self.assertNotIn(key, " ".join(args))
            output = ""
            if args[1] == "inspect":
                expression = args[3]
                output = json.dumps({"com.docker.compose.project":"freqtrade","com.docker.compose.project.config_files":str(home/'active-compose.json')}) if "Labels" in expression else '"sha256:test"'
                if ".Image" in expression: output = "sha256:test\n"
                if "Entrypoint" in expression: output = '["/bin/sh","/opt/quant/scripts/start-engine"]'
                if "Cmd" in expression: output = "null"
                if "Env" in expression: output = '[]'
            elif args[1] == "exec":
                code = args[-1]
                if code == connector.RPC:
                    state = before if not active else {"dry_run":False,"exchange":"hyperliquid","state":"running" if broken else "stopped","max_open_trades":0,"open_trades":0}
                    output = json.dumps(state)
                elif code == connector.INSTALL:
                    self.installed.append(json.loads(kwargs["input"]))
                    output = "installed"
                else:
                    output = json.dumps({"ok":True,"report":{"perps_account_value_usdc":collateral,"positions":0,"open_orders":0,"orders_sent":0}})
            elif args[1] == "compose":
                target = args[args.index("up") - 1]
                self.activations.append(target)
                active = target.endswith("compose-hyperliquid.json")
                self.assertEqual(args[-1], "freqtrade-engine")
                self.assertIn("--no-deps", args)
            return SimpleNamespace(returncode=0, stdout=output, stderr="")
        with tempfile.TemporaryDirectory() as directory:
            home = Path(directory)
            (home/'active-compose.json').write_text('{}')
            private = home/"credentials.json"
            private.write_text(json.dumps({"exchange":{"walletAddress":"0x"+"1"*40,"privateKey":key}}))
            private.chmod(0o600)
            env = home/"local.env";env.write_text("");env.chmod(0o600)
            argv = ["raccorder_hyperliquid.py","--mode","live-stopped","--private",str(private),"--env-file",str(env)] + (["--apply"] if apply else [])
            with patch("sys.argv",argv), patch.object(connector.subprocess,"run",side_effect=run), patch.object(connector.Path,"home",return_value=home), patch.object(connector.time,"sleep"), contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
                result = connector.main()
            return result

    def test_verification_alone_never_replaces_the_engine(self):
        self.assertEqual(self.run_flow(), 0)
        self.assertEqual(self.activations, [])
        self.assertEqual(self.installed, [])

    def test_real_connection_is_stopped_with_separate_database_and_final_override(self):
        self.assertEqual(self.run_flow(apply=True), 0)
        self.assertEqual(len(self.activations), 1)
        self.assertFalse(self.installed[0]["profile"]["dry_run"])
        self.assertEqual(self.installed[0]["profile"]["initial_state"], "stopped")
        self.assertIn("trades-hyperliquid-live-stopped-", self.installed[0]["database"])
        self.assertTrue(any(any(arg.endswith('active-compose.json') for arg in call) for call in self.commands if call[1]=='compose'))

    def test_incorrect_post_restart_state_rolls_back(self):
        with self.assertRaisesRegex(RuntimeError, "non validé"):
            self.run_flow(apply=True, broken=True)
        self.assertEqual(len(self.activations), 2)
        self.assertTrue(self.activations[-1].endswith("compose-previous.json"))

    def test_missing_perpetual_collateral_blocks_all_mutation(self):
        with self.assertRaisesRegex(ValueError, "collatéral"):
            self.run_flow(apply=True, collateral=0)
        self.assertEqual(self.activations, [])
        self.assertEqual(self.installed, [])
