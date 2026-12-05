import tempfile
import unittest
from pathlib import Path
import sys
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts" / "research"))
from data_quality import inspect, inspect_frame


class DataQualityTests(unittest.TestCase):
    def frame(self):
        return pd.DataFrame({
            "date": pd.date_range("2025-01-01", periods=3, freq="15min", tz="UTC"),
            "open": [10., 10., 10.], "high": [11., 11., 11.],
            "low": [9., 9., 9.], "close": [10., 10., 10.], "volume": [1., 1., 1.],
        })

    def test_valid(self):
        self.assertEqual(inspect_frame(self.frame(), "15m", "futures")["status"], "pass")

    def test_nonfinite_and_nonpositive(self):
        f = self.frame()
        f.loc[0, "volume"] = float("inf")
        f.loc[1, ["open", "high", "low", "close"]] = 0.
        r = inspect_frame(f, "15m", "futures")
        self.assertEqual(r["status"], "review")
        self.assertEqual(r["nonfinite_rows"], 1)
        self.assertEqual(r["invalid_price_rows"], 1)

    def test_funding_negative_allowed(self):
        f = self.frame()
        f[["open", "high", "low", "close"]] = -0.001
        self.assertEqual(inspect_frame(f, "15m", "funding_rate")["status"], "pass")

    def test_order_and_grid(self):
        f = self.frame().iloc[[1, 0, 2]].reset_index(drop=True)
        f.loc[2, "date"] += pd.Timedelta(minutes=1)
        r = inspect_frame(f, "15m", "futures")
        self.assertTrue(r["unordered_timestamps"])
        self.assertEqual(r["off_grid_timestamps"], 1)
        self.assertEqual(r["status"], "review")

    def test_feather_names(self):
        with tempfile.TemporaryDirectory() as tmp:
            for name in ("BTC_USDC_USDC-15m-futures.feather", "BTC_USDC_USDC-15m-funding_rate.feather"):
                path = Path(tmp) / name
                self.frame().to_feather(path)
                self.assertEqual(inspect(path)["status"], "pass")

    def test_gap_duplicate_and_invalid_date(self):
        f = self.frame()
        f.loc[1, "date"] = f.loc[0, "date"]
        self.assertEqual(inspect_frame(f, "15m", "futures")["duplicate_timestamps"], 1)
        self.assertEqual(inspect_frame(f, "15m", "futures")["missing_intervals"], 1)
        f.loc[1, "date"] = pd.NaT
        self.assertEqual(inspect_frame(f, "15m", "futures")["invalid_dates"], 1)
