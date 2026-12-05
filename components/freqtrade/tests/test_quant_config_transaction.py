import copy
import hashlib
import json
import pathlib
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "scripts"))
import quant_config_transaction as tx


class TransactionTests(unittest.TestCase):
    def setUp(self):
        self.old = {"dry_run": True, "stake_currency": "USDC",
                    "strategy": "Active", "timeframe": "5m", "stake_amount": 30,
                    "max_open_trades": 1, "initial_state": "running",
                    "exchange": {"name": "hyperliquid", "pair_whitelist": ["BTC/USDC:USDC"]},
                    "api_server": {"password": "dummy"}}
        self.new = copy.deepcopy(self.old)
        self.new["stake_amount"] = 25

    def bundle(self):
        base, candidate = (json.dumps(x).encode() for x in (self.old, self.new))
        manifest = {"base_sha256": tx.digest(base), "candidate_sha256": tx.digest(candidate)}
        evidence = {"status": "passed", "scope": "schema_and_strategy_discovery_only",
                    "candidate_sha256": tx.digest(candidate), "strategy": "Active"}
        return base, candidate, manifest, evidence

    def test_apply_and_restore(self):
        base, candidate, manifest, evidence = self.bundle()
        with tempfile.TemporaryDirectory() as tmp:
            root = tx.rehearse(base, candidate, manifest, evidence, tmp)
            report = json.loads((root / "transaction.json").read_text())
            self.assertEqual(report["status"], "passed")
            self.assertEqual(report["applied_sha256"], tx.digest(candidate))
            self.assertEqual(report["restored_sha256"], tx.digest(base))
            self.assertNotEqual(report["applied_sha256"], report["restored_sha256"])
            self.assertEqual((root / "config.rehearsal.json").read_bytes(), base)
            self.assertEqual((root / "config.before.json").read_bytes(), base)
            self.assertEqual((root / "config.before.json").stat().st_mode & 0o777, 0o600)
            self.assertEqual(root.stat().st_mode & 0o777, 0o700)

    def test_stale_base(self):
        base, candidate, manifest, evidence = self.bundle()
        with self.assertRaises(ValueError):
            tx.check_candidate(base+b" ", candidate, manifest, evidence)

    def test_tampered_candidate(self):
        base, candidate, manifest, evidence = self.bundle()
        with self.assertRaises(ValueError):
            tx.check_candidate(base, candidate+b" ", manifest, evidence)

    def test_bad_evidence(self):
        base, candidate, manifest, evidence = self.bundle()
        for key, value in (("status", "failed"), ("scope", "other"),
                           ("strategy", "Other"), ("candidate_sha256", "0"*64)):
            with self.subTest(key=key):
                with self.assertRaises(ValueError):
                    tx.check_candidate(base, candidate, manifest, dict(evidence, **{key: value}))

    def test_sensitive_changes_rejected_even_with_matching_hashes(self):
        original = copy.deepcopy(self.new)
        for key, value in (("dry_run", False), ("initial_state", "stopped"),
                           ("api_server", {"password": "changed"}), ("db_url", "sqlite:///other")):
            self.new = dict(original, **{key: value})
            with self.subTest(key=key):
                with self.assertRaises(ValueError):
                    tx.check_candidate(*self.bundle())

    def test_identical_candidate_refused(self):
        self.new = copy.deepcopy(self.old)
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                tx.rehearse(*self.bundle(), tmp)
            self.assertEqual(list(pathlib.Path(tmp).iterdir()), [])

    def test_failed_replace_preserves_original(self):
        with tempfile.TemporaryDirectory() as tmp:
            target = pathlib.Path(tmp) / "config.json"
            target.write_bytes(b"original")
            with patch.object(tx.os, "replace", side_effect=OSError("test failure")):
                with self.assertRaises(OSError):
                    tx.atomic_write(target, b"candidate")
            self.assertEqual(target.read_bytes(), b"original")
            self.assertEqual(list(pathlib.Path(tmp).iterdir()), [target])


if __name__ == "__main__":
    unittest.main()
