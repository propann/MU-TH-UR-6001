import copy
import importlib.util
import json
import pathlib
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("quant_config", pathlib.Path(__file__).resolve().parents[1] / "scripts" / "quant_config.py")
qc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(qc)


class ConfigTests(unittest.TestCase):
    def setUp(self):
        self.base = {
            "dry_run": True, "stake_currency": "USDC",
            "strategy": "Old", "timeframe": "5m", "stake_amount": 30,
            "max_open_trades": 1, "initial_state": "running",
            "exchange": {"name": "hyperliquid", "pair_whitelist": ["BTC/USDC:USDC", "ETH/USDC:USDC"], "key": "fake"},
            "api_server": {"password": "fake"}
        }
        self.draft = {"strategy": "New", "timeframe": "15m", "stake_amount": 25, "max_open_trades": 1, "pairs": ["BTC/USDC:USDC"]}

    def test_candidate_preserves_base(self):
        before = copy.deepcopy(self.base)
        candidate = qc.prepare(self.base, self.draft, ["New"])
        self.assertEqual(self.base, before)
        self.assertEqual(candidate["strategy"], "New")
        self.assertEqual(candidate["exchange"]["pair_whitelist"], self.draft["pairs"])
        self.assertEqual(candidate["exchange"]["key"], "fake")
        self.assertEqual(candidate["api_server"], before["api_server"])
        self.assertEqual(candidate["initial_state"], before["initial_state"])

    def test_live_and_unknown_rejected(self):
        for mode in (False, None, "true", 1):
            with self.subTest(mode=mode):
                with self.assertRaises(ValueError):
                    qc.prepare(dict(self.base, dry_run=mode), self.draft, ["New"])

    def test_extra_fields_rejected(self):
        for field in ("dry_run", "exchange", "api_server", "db_url", "initial_state"):
            with self.assertRaises(ValueError):
                qc.prepare(self.base, dict(self.draft, **{field: False}), ["New"])

    def test_invalid_budget_and_count(self):
        for field, value in (("stake_amount", -1), ("stake_amount", float("nan")), ("stake_amount", True), ("max_open_trades", 0), ("max_open_trades", 21), ("max_open_trades", True)):
            with self.subTest(field=field, value=value):
                with self.assertRaises(ValueError):
                    qc.prepare(self.base, dict(self.draft, **{field: value}), ["New"])

    def test_strategy_timeframe_pairs(self):
        for field, value in (("strategy", "Missing"), ("timeframe", "bad"), ("pairs", []), ("pairs", ["SOL/USDC:USDC"]), ("pairs", ["BTC/USDC:USDC"]*2)):
            with self.assertRaises(ValueError):
                qc.prepare(self.base, dict(self.draft, **{field: value}), ["New"])

    def test_supplement_rejected(self):
        with self.assertRaises(ValueError):
            qc.prepare(dict(self.base, add_config_files=["private.json"]), self.draft, ["New"])

    def test_cli_writes_private_candidate_not_base(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            base, draft, out = root/"base.json", root/"draft.json", root/"out"
            original = json.dumps(self.base).encode()
            base.write_bytes(original)
            draft.write_text(json.dumps(self.draft))
            with patch("sys.argv", ["quant_config", "--base", str(base), "--draft", str(draft), "--output-dir", str(out), "--strategy", "New"]):
                qc.main()
            candidate_dir, = out.iterdir()
            candidate = candidate_dir/"config.candidate.json"
            manifest = json.loads((candidate_dir/"manifest.json").read_text())
            self.assertEqual(base.read_bytes(), original)
            self.assertEqual(manifest["base_sha256"], qc.fingerprint(original))
            self.assertEqual(manifest["candidate_sha256"], qc.fingerprint(candidate.read_bytes()))
            self.assertEqual(candidate.stat().st_mode & 0o777, 0o600)
            self.assertEqual(candidate_dir.stat().st_mode & 0o777, 0o700)


if __name__ == "__main__":
    unittest.main()
