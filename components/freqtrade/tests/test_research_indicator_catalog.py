"""Native TA-Lib qualification; run inside the research image."""
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import research_indicator_catalog as catalog
import numpy as np
import pandas as pd

class IndicatorTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)
        directory=self.root/"data"/"hyperliquid"/"futures"
        directory.mkdir(parents=True)
        self.path=directory/"BTC_USDC_USDC-15m-futures.feather"
        close=100+np.arange(500,dtype=float)*.01+np.sin(np.arange(500)/8)
        self.frame=pd.DataFrame(dict(date=pd.date_range("2026-01-01",periods=500,freq="15min",tz="UTC"),
                           open=close,high=close+1,low=close-1,close=close,volume=np.full(500,100.)))
        self.frame.to_feather(self.path)
        p=patch.object(catalog.lab,"DATA",self.root)
        p.start()
        self.addCleanup(p.stop)

    def test_catalogue(self):
        result=catalog.catalogue()
        self.assertEqual(result["library"],"TA-Lib")
        self.assertGreater(len(result["indicators"]),100)
        self.assertTrue(any(x["name"]=="RSI" and x["supported"] for x in result["indicators"]))

    def test_sma_against_independent_mean(self):
        result=catalog.evaluate("BTC/USDC:USDC","SMA")
        period=result["parameters"]["timeperiod"]
        key=result["outputs"][0]
        expected=self.frame.close.rolling(period).mean().iloc[-1]
        self.assertAlmostEqual(result["rows"][-1]["values"][key],expected,places=8)
        self.assertTrue(result["audit"][0]["prefix_stable"])
        self.assertEqual(result["audit"][0]["missing"],0)

    def test_multiple_outputs(self):
        result=catalog.evaluate("BTC/USDC:USDC","MACD")
        self.assertEqual(len(result["outputs"]),3)
        self.assertTrue(all(x["prefix_stable"] for x in result["audit"]))
        self.assertEqual(len(result["rows"]),400)

    def test_invalid_selection(self):
        for pair,name in [("../","RSI"),("BTC/USDC:USDC","__import__")]:
            with self.assertRaises(ValueError):
                catalog.evaluate(pair,name)

    def test_gap_rejected(self):
        self.frame.drop(index=250).reset_index(drop=True).to_feather(self.path)
        with self.assertRaises(ValueError):
            catalog.evaluate("BTC/USDC:USDC","RSI")

    def test_concurrent_calculation_rejected(self):
        with catalog._gate:
            with self.assertRaises(BlockingIOError):
                catalog.evaluate("BTC/USDC:USDC","RSI")

    def test_custom_period(self):
        for period in (7, 42):
            result=catalog.evaluate("BTC/USDC:USDC","SMA",{"timeperiod":period})
            self.assertEqual(result["parameters"]["timeperiod"],period)
            self.assertEqual(result["lookback"],period-1)
            key=result["outputs"][0]
            self.assertAlmostEqual(result["rows"][-1]["values"][key],
                                   self.frame.close.rolling(period).mean().iloc[-1],places=8)
        self.assertEqual(catalog.evaluate("BTC/USDC:USDC","SMA")["parameters"]["timeperiod"],30)

    def test_invalid_parameters(self):
        for params in ({"timeperiod":0},{"timeperiod":501},{"timeperiod":True},
                       {"timeperiod":3.5},{"timeperiod":float("inf")},{"unknown":2},[],{"timeperiod":"14"}):
            with self.subTest(params=params),self.assertRaises(ValueError):
                catalog.evaluate("BTC/USDC:USDC","SMA",params)

    def test_custom_bbands(self):
        result=catalog.evaluate("BTC/USDC:USDC","BBANDS",{"timeperiod":20,"nbdevup":2.5,"nbdevdn":1.5})
        self.assertEqual(result["parameters"]["nbdevup"],2.5)
        self.assertEqual(len(result["outputs"]),3)
        mean=self.frame.close.iloc[-20:].mean()
        std=self.frame.close.iloc[-20:].std(ddof=0)
        values=result["rows"][-1]["values"]
        self.assertAlmostEqual(values["upperband"],mean+2.5*std,places=7)
        self.assertAlmostEqual(values["lowerband"],mean-1.5*std,places=7)

if __name__=="__main__":
    unittest.main()
