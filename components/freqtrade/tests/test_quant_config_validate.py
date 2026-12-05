import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location("quant_config_validate", pathlib.Path(__file__).resolve().parents[1] / "scripts" / "quant_config_validate.py")
validator = importlib.util.module_from_spec(spec)
spec.loader.exec_module(validator)

class ValidationTests(unittest.TestCase):
    def test_exact_strategy_ok(self):
        self.assertTrue(validator.assess("│ Active │ active.py │ OK │ No │", "Active"))

    def test_missing_strategy(self):
        with self.assertRaises(ValueError):
            validator.assess("│ ActiveV2 │ active.py │ OK │", "Active")

    def test_failed_strategy(self):
        with self.assertRaises(ValueError):
            validator.assess("│ Active │ active.py │ LOAD FAILED │", "Active")

    def test_duplicate_strategy(self):
        with self.assertRaises(ValueError):
            validator.assess("│ Active │ one.py │ OK │\n│ Active │ two.py │ OK │", "Active")

    def test_logged_error_even_with_ok_row(self):
        for error in ("freqtrade - ERROR - Configuration error", "CRITICAL - Invalid configuration"):
            with self.assertRaises(ValueError):
                validator.assess(error + "\n│ Active │ active.py │ OK │", "Active")

    def test_deprecation_warning_not_fatal(self):
        self.assertTrue(validator.assess("FutureWarning: deprecated\n│ Active │ active.py │ OK │", "Active"))

if __name__ == "__main__":
    unittest.main()
