import importlib.util
import pathlib
import unittest
import sys
import tempfile
from unittest.mock import patch

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'scripts'))

spec = importlib.util.spec_from_file_location("quant_operator", pathlib.Path(__file__).resolve().parents[1] / "scripts" / "quant_operator.py")
operator = importlib.util.module_from_spec(spec)
spec.loader.exec_module(operator)


class OperatorTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env = patch.dict('os.environ', {'QUANT_GATE_DIR': tmp.name})
        env.start()
        self.addCleanup(env.stop)
        self.gate_dir = tmp.name

    def test_operator_refuses_concurrent_maintenance(self):
        calls, call = self.fixture()
        with operator.maintenance_gate(self.gate_dir):
            self.assertEqual(operator.execute('start', 'Bearer fake', call)[0], 409)
        self.assertEqual(calls, [])

    def test_gate_missing_fails_closed(self):
        calls, call = self.fixture()
        with self.assertRaises(RuntimeError):
            operator.execute('start', 'Bearer fake', call, self.gate_dir + '/absent')
        self.assertEqual(calls, [])

    def fixture(self, mode=True, state="stopbuy", positions=None):
        calls = []
        def call(route, token, method="GET"):
            calls.append((route, method))
            if route == "show_config":
                return {"dry_run": mode, "state": state}
            if route == "status":
                return [] if positions is None else positions
            return {"status": "accepted"}
        return calls, call

    def test_allowed_actions(self):
        for action, route in operator.ACTIONS.items():
            with self.subTest(action=action):
                calls, call = self.fixture()
                self.assertEqual(operator.execute(action, "Bearer fake", call)[0], 200)
                self.assertEqual(calls[-1], (route, "POST"))

    def test_live_and_unknown_mode(self):
        for mode in (False, None, "true", 1):
            calls, call = self.fixture(mode=mode)
            self.assertEqual(operator.execute("start", "Bearer fake", call)[0], 403)
            self.assertEqual(calls, [("show_config", "GET")])

    def test_invalid_action(self):
        for action in ("forceenter", "forceexit", "delete", [], None):
            calls, call = self.fixture()
            self.assertEqual(operator.execute(action, "Bearer fake", call)[0], 400)
            self.assertEqual(calls, [])

    def test_stop_reload_requires_pause_and_no_positions(self):
        for action in ("stop", "reload"):
            for state, positions in (("running", []), ("stopbuy", [{"id": 1}]), ("stopped", {})):
                calls, call = self.fixture(state=state, positions=positions)
                self.assertEqual(operator.execute(action, "Bearer fake", call)[0], 409)
                self.assertTrue(all(method == "GET" for _, method in calls))

    def test_auth_failure_does_not_send_command(self):
        calls = []
        def call(route, token, method="GET"):
            calls.append((route, method))
            raise PermissionError("invalid token")
        with self.assertRaises(PermissionError):
            operator.execute("start", "Bearer fake", call)
        self.assertEqual(calls, [("show_config", "GET")])


if __name__ == "__main__":
    unittest.main()
