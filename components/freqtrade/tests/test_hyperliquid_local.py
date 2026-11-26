import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1] / "scripts"))
import hyperliquid_research as lab

class LocalLabTests(unittest.TestCase):
    def test_range(self):
        self.assertEqual(lab.validate_range("20260101-20260201"),"20260101-20260201")
        for value in ("20260101","20260201-20260101","20200101-20220101","20990101-20990201"):
            with self.assertRaises(lab.common.ResearchError):
                lab.validate_range(value)

    def test_plan_rejects_bad_inputs(self):
        for strategy,fee,pairs in [("unknown",.001,lab.PAIRS),("IchiV1Research",float("nan"),lab.PAIRS),("IchiV1Research",.001,["BTC/USDT"])]:
            with self.assertRaises(lab.common.ResearchError):
                lab.plan(strategy,"20260101-20260201",fee,pairs)

    def test_registry(self):
        with tempfile.TemporaryDirectory() as d,patch.object(lab,"DATA",Path(d)):
            item={"id":"abc","created_at":"2026-01-01","status":"failed"}
            lab.record(item)
            self.assertEqual(lab.history(),[item])

    def test_command_drops_overrides(self):
        with patch.dict(lab.os.environ,{"FREQTRADE__DRY_RUN":"false"}),patch.object(lab.subprocess,"run") as call:
            lab.command(["--version"])
            self.assertNotIn("FREQTRADE__DRY_RUN",call.call_args.kwargs["env"])
            self.assertEqual(call.call_args.args[0],["freqtrade","--version"])
