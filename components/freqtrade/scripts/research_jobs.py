"""Opt-in bounded local backtest execution; never touches trading state."""
import os
import threading
import math
import secrets
from datetime import datetime, timezone, timedelta
import hyperliquid_research as lab

TOKEN = secrets.token_hex(32)
_guard = threading.Lock()
_state = {"status": "idle"}
def enabled():
    return os.environ.get("QUANT_BACKTEST_STUDIO") == "1"

def status():
    with _guard:
        return dict(_state)

def validate(body):
    if not isinstance(body, dict) or set(body) != {"strategy", "timerange", "fee", "pairs"}:
        raise ValueError("Invalid job fields")
    if type(body["fee"]) not in (int, float) or not math.isfinite(body["fee"]):
        raise ValueError("Invalid fee")
    if not isinstance(body["pairs"], list) or not all(isinstance(p, str) for p in body["pairs"]):
        raise ValueError("Invalid pairs")
    if not isinstance(body["strategy"], str) or not isinstance(body["timerange"], str):
        raise ValueError("Invalid selection")
    return lab.plan(body["strategy"], body["timerange"], body["fee"], body["pairs"])

def coverage(item):
    start, end = [datetime.strptime(x, "%Y%m%d").replace(tzinfo=timezone.utc)
                  for x in item["timerange"].split("-")]
    start -= timedelta(hours=60)
    entries = lab.inventory()
    for pair in item["pairs"]:
        for tf, kind, minutes in (("15m","futures",15), ("1h","futures",60), ("1h","funding_rate",60)):
            row = next((r for r in entries if (r["pair"],r["timeframe"],r["kind"]) == (pair,tf,kind)), None)
            if not row or row["status"] != "complete" or datetime.fromisoformat(row["start"]) > start or datetime.fromisoformat(row["end"]) < end-timedelta(minutes=minutes):
                raise ValueError("Historique incomplet : "+pair+" "+tf+" "+kind)

def launch(body):
    if not enabled():
        raise PermissionError("Studio disabled")
    return submit(validate(body), lab.run, "backtest")

def submit(item, runner, kind):
    if not enabled():
        raise PermissionError("Studio disabled")
    with _guard:
        if _state["status"] in ("queued","running"):
            raise BlockingIOError("Job active")
        _state.clear()
        _state.update(status="queued", kind=kind, strategy=item["strategy"], timerange=item["timerange"])
    def work():
        try:
            lab.common.RESEARCH_DIR = lab.DATA
            lab.common.LOCK_PATH = lab.DATA / "research.lock"
            with lab.common.research_lock():
                coverage(item)
                with _guard:
                    _state["status"] = "running"
                result = runner(item)
            with _guard:
                _state.update(status="completed", experiment_id=result["id"])
        except Exception as exc:
            with _guard:
                _state.update(status="failed", error=str(exc) if isinstance(exc, (ValueError,lab.common.ResearchError)) else type(exc).__name__)
    try:
        threading.Thread(target=work, daemon=True).start()
    except Exception:
        with _guard:
            _state.update(status="failed", error="Worker unavailable")
        raise
    return status()
