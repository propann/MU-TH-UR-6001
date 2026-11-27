"""Offline validation of Hyperopt limits and shared job exclusion."""
import sys
import unittest
import tempfile
import json
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import research_hyperopt as opt
import research_jobs as jobs

class HyperoptTests(unittest.TestCase):
    def setUp(self):
        self.body=dict(strategy="IchiV1Research",timerange="20261101-20261122",
                       fee=.0005,pairs=["BTC/USDC:USDC"],epochs=50,workers=2,
                       seed=42,spaces=["roi","stoploss"],loss="MultiMetricHyperOptLoss")

    def test_allowed(self):
        with patch.object(jobs,"validate",return_value={"strategy":"IchiV1Research"}):
            self.assertEqual(opt.validate(self.body)["workers"],2)
            self.assertEqual(opt.validate({**self.body,"workers":1})["workers"],1)

    def test_reject_limits(self):
        for extra in ({"workers":3},{"workers":0},{"workers":True},{"epochs":501},
                      {"seed":0},{"spaces":["all"]},{"spaces":["roi","roi"]},
                      {"loss":"arbitrary.py"},{"command":"trade"}):
            with self.subTest(extra=extra),self.assertRaises(ValueError):
                opt.validate({**self.body,**extra})

    def test_shared_exclusion(self):
        for kind in ("backtest","hyperopt"):
            with patch.object(jobs,"enabled",return_value=True),patch.object(jobs,"_state",{"status":"running","kind":kind}):
                with self.assertRaises(BlockingIOError):
                    jobs.submit({},opt.run,"hyperopt")
                with self.assertRaises(BlockingIOError):
                    jobs.submit({},jobs.lab.run,"backtest")

    def test_disabled(self):
        with patch.object(jobs,"enabled",return_value=False):
            with self.assertRaises(PermissionError):
                jobs.submit({},opt.run,"hyperopt")

    def test_verified_json_lines_result(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d); run_id="a"*32
            folder=root/"hyperopt_studio"/run_id/"hyperopt_results";folder.mkdir(parents=True)
            report=folder/"sample.fthypt"
            report.write_text("\n".join(json.dumps({"current_epoch":i,"loss":loss,"results_metrics":{"profit_total":.01,"total_trades":5},"params_dict":{"buy_rsi":30+i}}) for i,loss in [(1,.5),(2,.2)]))
            record={"id":run_id,"status":"completed","strategy":"IchiV1Research","timerange":"20261101-20261122","epochs":2,"report":report.name,"report_sha256":opt.lab.common.sha256(report)}
            with patch.object(opt.lab,"DATA",root),patch.object(opt,"history",return_value=[record]):
                result=opt.result_summary(run_id)
                self.assertEqual(result["best"]["epoch"],2)
                self.assertEqual(result["best"]["parameters"]["buy_rsi"],32)
                report.write_text("changed")
                with self.assertRaises(ValueError):opt.result_summary(run_id)
                with self.assertRaises(ValueError):opt.result_summary("../outside")

if __name__=="__main__":
    unittest.main()
