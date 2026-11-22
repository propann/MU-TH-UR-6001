import json
import tempfile
import unittest
from pathlib import Path
from scripts.preparer_hyperliquid import private_payload, save_private


class HyperliquidSetupTests(unittest.TestCase):
    def test_private_override_is_dry_run_exclusive_and_protected(self):
        payload = private_payload("0x" + "1" * 40, "0x" + "2" * 64)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "private.json"
            save_private(path, payload)
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            self.assertTrue(json.loads(path.read_text())["dry_run"])
            with self.assertRaises(FileExistsError):
                save_private(path, payload)
            self.assertEqual(json.loads(path.read_text())["exchange"]["walletAddress"], "0x" + "1" * 40)

    def test_invalid_credentials_and_git_destination_rejected(self):
        with self.assertRaises(ValueError):
            private_payload("invalid", "invalid")
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / ".git").mkdir()
            (root / ".git/HEAD").write_text("ref: refs/heads/main\n")
            with self.assertRaises(ValueError):
                save_private(root / "private.json", {"dry_run": True})
