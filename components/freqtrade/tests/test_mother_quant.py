import json
import unittest
from unittest.mock import patch
from scripts import mother_quant as mq

def fixture():
    return [{"universe":[{"name":coin} for coin in mq.COINS]}, [
        {"markPx":"102","prevDayPx":"100","oraclePx":"101","funding":"0.0001","dayNtlVlm":"10000","openInterest":"20"}
        for _ in mq.COINS]]

class MotherQuantTests(unittest.TestCase):
    def test_breadth_and_funding(self):
        result=mq.analyze(fixture(), 1000)
        self.assertEqual(result["diagnostic"]["regime_24h"],"broad_rise")
        self.assertEqual(result["markets"][0]["funding_hourly_pct"],0.01)
        self.assertEqual(result["coverage"]["observed"],5)
        json.dumps(result,allow_nan=False)

    def test_partial_and_nonfinite(self):
        data=fixture()
        data[1][0]["markPx"]="NaN"
        data[1][1]["funding"]="Infinity"
        result=mq.analyze(data,1000)
        self.assertEqual(result["coverage"]["observed"],4)
        self.assertEqual(result["diagnostic"]["regime_24h"],"insufficient_data")
        self.assertIsNone(result["markets"][0]["funding_hourly_pct"])

    def test_mismatch_refused(self):
        with self.assertRaises(mq.MarketError):
            mq.analyze([{"universe":[]},[{}]],1000)

    def test_cached_public_call_only(self):
        with patch.object(mq,"_cache",None), patch.object(mq,"_attempted_at",-1000), patch.object(mq,"public_info",return_value=fixture()) as call:
            mq.snapshot()
            mq.snapshot()
            call.assert_called_once_with({"type":"metaAndAssetCtxs"})

    def test_failed_public_call(self):
        with patch.object(mq,"_cache",None), patch.object(mq,"_attempted_at",-1000), patch.object(mq,"public_info",side_effect=OSError):
            with self.assertRaises(mq.MarketError):
                mq.snapshot()
