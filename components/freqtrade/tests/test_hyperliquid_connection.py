import json
import unittest
from pathlib import Path
from scripts.raccorder_hyperliquid import build_profile


class ConnectionTests(unittest.TestCase):
    def test_live_account_connection_does_not_enable_entries_or_mutate_example(self):
        example = json.loads((Path(__file__).parents[1]/"config_examples/quantcore.hyperliquid.dry-run.json").read_text())
        credentials = {"exchange":{"walletAddress":"public-test", "privateKey":"private-test"}}
        profile = build_profile(example, credentials, "live-stopped")
        self.assertFalse(profile["dry_run"])
        self.assertEqual(profile["initial_state"], "stopped")
        self.assertEqual(profile["max_open_trades"], 0)
        self.assertFalse(profile["force_entry_enable"])
        self.assertEqual(profile["exchange"]["name"], "hyperliquid")
        self.assertEqual(profile["exchange"]["key"], "")
        self.assertEqual(profile["exchange"]["privateKey"], "private-test")
        self.assertTrue(example["dry_run"])
        self.assertEqual(example["exchange"]["privateKey"], "")
        self.assertTrue(build_profile(example, credentials, "dry-run")["dry_run"])
