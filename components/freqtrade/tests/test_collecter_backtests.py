import io
import unittest
import zipfile
import hashlib
import tempfile
from pathlib import Path
from unittest.mock import patch
from scripts.collecter_backtests import decode_archive, validate, months, month_rows


class DatasetTests(unittest.TestCase):
    def test_zip_csv_normalized_without_extracting_paths(self):
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as archive:
            archive.writestr("BTCUSDT-1d-2021-01.csv", "open_time,open,high,low,close,volume,a,b,c,d,e,f\n1609459200000,10,12,9,11,3,0,0,0,0,0,0\n")
        self.assertEqual(decode_archive(buffer.getvalue(), "BTCUSDT-1d-2021-01.zip", 86400000), [[1609459200000,10,12,9,11,3]])

    def test_rejects_gaps_duplicates_nan_and_bad_prices(self):
        for rows in [[], [[0,1,2,0.5,1,0],[0,1,2,0.5,1,0]], [[0,1,2,0.5,1,float('nan')]], [[0,1,0.9,0.5,1,0]], [[0,1,2,0.5,1,0],[120000,1,2,0.5,1,0]]]:
            with self.assertRaises(ValueError):
                validate(rows, 60000)

    def test_month_range(self):
        self.assertEqual(months("2021-12", "2022-02"), ["2021-12","2022-01","2022-02"])
        with self.assertRaises(ValueError):
            months("2099-01", "2099-02")

    def test_checksum_and_complete_month_required_before_publication(self):
        buffer = io.BytesIO()
        name = 'BTCUSDT-1d-2021-01.zip'
        text = ''.join(f'{1609459200000 + day * 86400000},10,12,9,11,3,0,0,0,0,0,0\n' for day in range(31))
        with zipfile.ZipFile(buffer, 'w') as archive:
            archive.writestr(name[:-4] + '.csv', text)
        data = buffer.getvalue()
        checksum = (hashlib.sha256(data).hexdigest() + '  ' + name).encode()
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            with patch('scripts.collecter_backtests.fetch', side_effect=[checksum, data]) as download:
                rows, provenance = month_rows(root, 'BTCUSDT', '1d', '2021-01')
                self.assertEqual(len(rows), 31)
                self.assertEqual(download.call_count, 2)
            with patch('scripts.collecter_backtests.fetch', side_effect=AssertionError('reprise sans réseau')):
                self.assertEqual(month_rows(root, 'BTCUSDT', '1d', '2021-01')[1], provenance)
                (root / 'archives/BTCUSDT/1d' / name).write_bytes(b'corruption')
                with self.assertRaisesRegex(ValueError, 'SHA256 incorrect'):
                    month_rows(root, 'BTCUSDT', '1d', '2021-01')
