import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from scripts.collecter_hyperliquid import main, info


class HyperliquidCollectionTests(unittest.TestCase):
    def test_public_post_without_credentials(self):
        with patch('scripts.collecter_hyperliquid.urllib.request.urlopen', return_value=io.BytesIO(b'[]')) as call:
            self.assertEqual(info({'type':'metaAndAssetCtxs'}), [])
            request = call.call_args.args[0]
            self.assertEqual(request.full_url, 'https://api.hyperliquid.xyz/info')
            self.assertEqual(request.get_method(), 'POST')
            self.assertEqual(request.data, b'{"type": "metaAndAssetCtxs"}')
            self.assertNotIn('Authorization', request.headers)

    def test_closed_candles_and_provenance_remain_native(self):
        now = 1609459200
        step = 900000
        end = now * 1000
        candles = [{'t':t, 'o':'10','h':'12','l':'9','c':'11','v':'3'} for t in [end-step, end]]
        with tempfile.TemporaryDirectory() as directory:
            with patch('sys.argv', ['collecter_hyperliquid.py','--coins','BTC','--output',directory]), patch('scripts.collecter_hyperliquid.time.time',return_value=now), patch('scripts.collecter_hyperliquid.time.sleep'), patch('scripts.collecter_hyperliquid.info',side_effect=[[{'universe':[{'name':'BTC'}]},[]],candles]) as api:
                self.assertEqual(main(), 0)
            self.assertEqual([c.args[0]['type'] for c in api.call_args_list], ['metaAndAssetCtxs','candleSnapshot'])
            target = Path(directory) / 'BTC_USDC_USDC-15m-futures.json'
            self.assertEqual(len(json.loads(target.read_text())), 1)
            manifest = json.loads(target.with_suffix('.manifest.json').read_text())
            self.assertEqual(manifest['provider'], 'hyperliquid')
            self.assertEqual(manifest['last_open_ms'], end-step)
