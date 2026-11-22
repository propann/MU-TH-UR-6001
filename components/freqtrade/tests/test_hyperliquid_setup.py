import json
import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path
from scripts.preparer_hyperliquid import private_payload, save_private, check_private, main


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

    def test_existing_valid_file_skips_secret_prompts_and_remains_unchanged(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "private.json"
            save_private(path, private_payload("0x" + "1" * 40, "0x" + "2" * 64))
            previous = path.read_bytes()
            with patch("sys.argv", ["preparer_hyperliquid.py", "--output", str(path)]), patch("builtins.input", side_effect=AssertionError("aucune ressaisie")), patch("builtins.print"):
                self.assertEqual(main(), 0)
            self.assertEqual(path.read_bytes(), previous)

    def test_existing_malformed_file_or_open_permissions_are_reported_without_values(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "private.json"
            path.write_text('{"exchange":{"privateKey":"valeur-privee-test"}}')
            path.chmod(0o600)
            with self.assertRaisesRegex(ValueError, "format Hyperliquid"):
                check_private(path)
            path.chmod(0o644)
            with self.assertRaisesRegex(ValueError, "Permissions"):
                check_private(path)
