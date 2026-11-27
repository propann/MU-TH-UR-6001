import tempfile
import unittest
from pathlib import Path
from scripts.strategy_studio import inventory, source, research_detail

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

    def test_research_detail_extracts_literals_without_execution(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / "Example.py").write_text('raise RuntimeError("never execute")\nclass Example(IStrategy):\n    timeframe = "15m"\n    stoploss = -0.08\n    buy_rsi = IntParameter(20, 50, default=30, space="buy")\n    minimal_roi = {"0": 0.02}\n    def populate_indicators(self): pass\n')
            item = research_detail(root, "Example", {"Example"})
            self.assertEqual(item["settings"]["stoploss"], -0.08)
            self.assertEqual(item["parameters"][0]["options"]["default"], 30)
            self.assertEqual(item["settings"]["minimal_roi"], {"0": 0.02})
            self.assertIn("populate_indicators", item["methods"])
            with self.assertRaises(ValueError):
                research_detail(root, "Example", set())
