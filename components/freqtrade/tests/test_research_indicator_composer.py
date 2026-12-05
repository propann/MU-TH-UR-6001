"""Native composition qualification in the research image."""
import unittest
import numpy as np
import talib
import research_indicator_composer as composer
import research_indicator_catalog as catalog
import test_research_indicator_catalog as fixtures

def node(id,op,source,**params):
    return dict(id=id,op=op,input=source,parameters=params)

class ComposerTests(unittest.TestCase):
    def setUp(self):
        self.close=100+np.arange(500)*.02+np.sin(np.arange(500)/8)
        self.values={"close":self.close}

    def test_chain(self):
        graph=composer.compile_graph([node("r","RSI","close",timeperiod=14),node("e","EMA","r.real",timeperiod=9)])
        out=composer.execute(self.values,graph)
        expected=talib.EMA(talib.RSI(self.close,timeperiod=14)[14:],timeperiod=9)
        np.testing.assert_allclose(out["e.real"][14:],expected,equal_nan=True)
        self.assertTrue(np.isnan(out["e.real"][:22]).all())

    def test_causal_transforms(self):
        graph=composer.compile_graph([node("r","return","close"),node("z","zscore","r.value",period=20)])
        full=composer.execute(self.values,graph)
        prefix=composer.execute({"close":self.close[:350]},graph)
        np.testing.assert_allclose(full["r.value"][1:],self.close[1:]/self.close[:-1]-1)
        np.testing.assert_allclose(full["z.value"][:350],prefix["z.value"],equal_nan=True)

    def test_multi_output(self):
        graph=composer.compile_graph([node("b","BBANDS","close",timeperiod=20),node("s","SMA","b.upperband",timeperiod=5)])
        out=composer.execute(self.values,graph)
        self.assertEqual(len(out),4)
        self.assertTrue(np.isfinite(out["s.real"][-1]))

    def test_invalid_graphs(self):
        for nodes in ([],[node("a","EMA","a.real")],[node("a","EMA","b.real"),node("b","RSI","close")],
                      [node("a","EMA","close"),node("a","RSI","close")],[node("a","exec","close")],
                      [node("a","zscore","close",period=501)],[node("a","SMA","close",timeperiod=True)],
                      [node("n"+str(i),"RSI","close") for i in range(9)]):
            with self.subTest(nodes=nodes),self.assertRaises(ValueError):
                composer.compile_graph(nodes)

    def test_invalid_values_not_filled(self):
        a=self.close.copy();a[50:55]=np.nan
        out=composer.execute({"close":a},composer.compile_graph([node("s","SMA","close",timeperiod=5)]))["s.real"]
        self.assertTrue(np.isnan(out[50:59]).all())
        self.assertTrue(np.isfinite(out[59]))

    def test_real_endpoint_shape(self):
        fixture=fixtures.IndicatorTests()
        fixture.setUp()
        try:
            result=composer.evaluate("BTC/USDC:USDC",[node("s","SMA","close",timeperiod=20)])
            self.assertEqual(len(result["rows"]),400)
            self.assertTrue(result["audit"][0]["prefix_stable"])
            self.assertEqual(len(result["graph_sha256"]),64)
        finally:
            fixture.doCleanups()

if __name__=="__main__":
    unittest.main()
