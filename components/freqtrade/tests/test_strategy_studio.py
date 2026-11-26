import tempfile
import unittest
from pathlib import Path
from scripts.strategy_studio import inventory, source

class StudioTests(unittest.TestCase):
    def test_inventory_does_not_execute(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            code = 'raise RuntimeError("never execute")\nclass IchiV1Research(IStrategy):\n    timeframe = "15m"\n    stoploss = -0.08\n'
            (root / "Ichi.py").write_text(code)
            item = inventory(root)[0]
            self.assertTrue(item["reference"])
            self.assertEqual(item["stoploss"], -0.08)
            self.assertEqual(source(root, "Ichi.py")["code"], code)
            self.assertEqual(source(root, "Ichi.py")["sha256"], item["sha256"])

    def test_no_traversal_or_symlink(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / "link.py").symlink_to("/etc/passwd")
            for name in ("../outside.py", "link.py", "config.json"):
                with self.assertRaises(ValueError):
                    source(root, name)

    def test_bad_python_is_visible(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / "broken.py").write_text("class :")
            self.assertTrue(inventory(root)[0]["unavailable"])
