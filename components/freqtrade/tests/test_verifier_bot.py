import json
import unittest
from scripts.verifier_bot import public_report, INSPECT


class BotCheckTests(unittest.TestCase):
    def test_private_fields_are_filtered_at_every_level(self):
        report=public_report({'engine':{'exchange':'hyperliquid','dry_run':False,'privateKey':'private-test','password':'password-test'},
                              'strategies':[{'class':'Example','privateKey':'private-test','order_types':{'stoploss':'limit','privateKey':'private-test'}}],
                              'balances':[{'currency':'USDC','free':10,'privateKey':'private-test'}]})
        text=json.dumps(report)
        self.assertNotIn('private-test',text);self.assertNotIn('password-test',text)
        self.assertEqual(report['engine']['exchange'],'hyperliquid')
        self.assertFalse(report['engine']['dry_run'])
        self.assertEqual(report['balances'][0]['free'],10)

    def test_remote_inspection_code_has_valid_syntax(self):
        compile(INSPECT,'remote-inspection','exec')
