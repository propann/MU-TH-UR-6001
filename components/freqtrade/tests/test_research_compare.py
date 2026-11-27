"""Offline regression tests for comparison; no Docker or exchange required."""
import json
import tempfile
import unittest
import sys
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import research_compare as compare

class CompareTests(unittest.TestCase):
    def setUp(self):
        self.item={"id":"a"*32,"strategy":"IchiV1Research","timerange":"20261101-20261122",
                   "pairs":["BTC/USDC:USDC"],"wallet_usdc":1000,"fee_per_side":.0005,
                   "status":"completed","config_sha256":"a","metrics":{"total_trades":2,"profit_total":.005}}
        self.report={"strategy":{"IchiV1Research":{"trades":[
            {"close_date":"2026-11-02 12:00:00+00:00","profit_abs":10,"pair":"BTC/USDC:USDC"},
            {"close_date":"2026-11-03 12:00:00+00:00","profit_abs":-5,"pair":"BTC/USDC:USDC"}]}}}

    def test_summary(self):
        result=compare.summarize(self.item,self.report)
        self.assertEqual([x["return_pct"] for x in result["curve"]],[1,.5])
        self.assertEqual(result["per_pair"][0]["profit_abs"],5)

    def test_zero_trades(self):
        self.item["metrics"]={"total_trades":0,"profit_total":0}
        self.report["strategy"]["IchiV1Research"]["trades"]=[]
        self.assertEqual(compare.summarize(self.item,self.report)["curve"],[])

    def test_inconsistent_profit(self):
        self.item["metrics"]["profit_total"]=.5
        with self.assertRaises(ValueError):
            compare.summarize(self.item,self.report)

    def test_invalid_ids(self):
        for ids in ([],["../secret"],["a"*32]*2,["b"*32]*5):
            with self.assertRaises(ValueError):
                compare.compare(ids)

    def test_integrity(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)/"experiments"/self.item["id"]
            root.mkdir(parents=True)
            file=root/"report.json"
            file.write_text(json.dumps(self.report))
            self.item.update(report=file.name,report_sha256=compare.lab.common.sha256(file))
            with patch.object(compare.lab,"DATA",Path(tmp)),patch.object(compare.lab,"history",return_value=[self.item]):
                self.assertEqual(compare.compare([self.item["id"]])["experiments"][0]["curve"][-1]["profit_abs"],5)
                file.write_text("{}")
                with self.assertRaisesRegex(ValueError,"integrity"):
                    compare.compare([self.item["id"]])

if __name__=="__main__":
    unittest.main()
