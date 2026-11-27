"""Unit tests for local Studio input and coverage; no exchange or real backtest."""
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import research_jobs as jobs

class StudioTests(unittest.TestCase):
    def setUp(self):
        self.body = dict(strategy="IchiV1Research", timerange="20261101-20261122",
                         fee=0.0005, pairs=["BTC/USDC:USDC"])

    def test_strict_input(self):
        with patch.object(jobs.lab, "plan", return_value={"ok": True}) as plan:
            self.assertEqual(jobs.validate(self.body), {"ok": True})
            plan.assert_called_once()
            for extra in ({"command":"trade"}, {"fee":True}, {"pairs":"BTC"}, {"fee":float("nan")}):
                with self.assertRaises(ValueError):
                    jobs.validate({**self.body, **extra})

    def test_disabled(self):
        with patch.object(jobs, "enabled", return_value=False):
            with self.assertRaises(PermissionError):
                jobs.launch(self.body)

    def test_coverage(self):
        rows = [dict(pair=self.body["pairs"][0], timeframe=tf, kind=kind,
                     status="complete", start="2026-10-29T12:00:00+00:00",
                     end=end) for tf,kind,end in (
                         ("15m","futures","2026-11-21T23:45:00+00:00"),
                         ("1h","futures","2026-11-21T23:00:00+00:00"),
                         ("1h","funding_rate","2026-11-21T23:00:00+00:00"))]
        with patch.object(jobs.lab, "inventory", return_value=rows):
            jobs.coverage(self.body)
            rows[0]["start"]="2026-11-01T00:00:00+00:00"
            with self.assertRaises(ValueError):
                jobs.coverage(self.body)
        with patch.object(jobs.lab, "inventory", return_value=rows[1:]):
            with self.assertRaises(ValueError):
                jobs.coverage(self.body)

if __name__ == "__main__":
    unittest.main()
