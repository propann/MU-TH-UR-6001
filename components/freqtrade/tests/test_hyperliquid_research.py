import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

class HyperliquidResearchTests(unittest.TestCase):
    def test_public_research_config(self):
        config = json.loads((ROOT / "config_examples/quantcore.hyperliquid.research.json").read_text())
        self.assertIs(config["dry_run"], True)
        self.assertEqual(config["initial_state"], "stopped")
        self.assertEqual(config["exchange"]["name"], "hyperliquid")
        self.assertEqual(config["trading_mode"], "futures")
        self.assertEqual(config["margin_mode"], "isolated")
        self.assertEqual(config["stake_currency"], "USDC")
        self.assertEqual(config["strategy"], "IchiV1Research")
        self.assertFalse(config["api_server"]["enabled"])
        self.assertFalse(config["telegram"]["enabled"])
        self.assertFalse(config["exchange"]["key"])
        self.assertFalse(config["exchange"]["secret"])
        self.assertTrue(all(p.endswith("/USDC:USDC") for p in config["exchange"]["pair_whitelist"]))
