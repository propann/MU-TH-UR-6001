import unittest
from scripts.hyperliquid_probe import account_report


class ProbeTests(unittest.TestCase):
    def payload(self):
        return {"exchange":{"walletAddress":"0x"+"1"*40,"privateKey":"0x"+"2"*64}}

    def test_real_account_and_api_authorization_are_public_reads(self):
        calls = []
        def info(body):
            calls.append(body["type"])
            return {"extraAgents":[{"address":"0x"+"3"*40,"validUntil":2000}],
                    "clearinghouseState":{"marginSummary":{"accountValue":"50"},"withdrawable":"48","assetPositions":[]},
                    "openOrders":[],"spotClearinghouseState":{"balances":[]},
                    "userFees":{"userAddRate":"0.00015","userCrossRate":"0.00045"}}[body["type"]]
        report = account_report(self.payload(), info, lambda _: "0x"+"3"*40, 1000)
        self.assertEqual(report["perps_account_value_usdc"], 50)
        self.assertEqual(report["orders_sent"], 0)
        self.assertFalse(report["signed_request_tested"])
        self.assertEqual(calls, ["extraAgents","clearinghouseState","openOrders","spotClearinghouseState","userFees"])
        self.assertNotIn("privateKey", str(report))

    def test_master_key_and_expired_delegation_are_refused(self):
        with self.assertRaisesRegex(ValueError, "compte principal"):
            account_report(self.payload(), lambda _: [], lambda _: "0x"+"1"*40, 1000)
        with self.assertRaisesRegex(ValueError, "expiré"):
            account_report(self.payload(), lambda _: [{"address":"0x"+"3"*40,"validUntil":500}], lambda _: "0x"+"3"*40, 1000)
