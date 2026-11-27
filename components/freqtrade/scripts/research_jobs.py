"""Opt-in bounded local backtest execution; never touches trading state."""
import os
import threading
import math
import secrets
import time
from datetime import datetime, timezone, timedelta
import hyperliquid_research as lab

TOKEN = secrets.token_hex(32)
_guard = threading.Lock()
_state = {"status": "idle"}
_clock = {}
def enabled():
    return os.environ.get("QUANT_BACKTEST_STUDIO") == "1"

def status():
    with _guard:
        result = dict(_state)
        if 'started' in _clock and result['status'] in ('queued','running','completed','failed'):
            result['elapsed_seconds'] = round(_clock.get('finished', time.monotonic()) - _clock['started'], 1)
        return result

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
        _clock.clear()
        _clock["started"] = time.monotonic()
        _state.update(status="queued", phase="coverage", job_id=secrets.token_hex(16), kind=kind, strategy=item["strategy"], timerange=item["timerange"], pairs=list(item.get("pairs", [])), submitted_at=datetime.now(timezone.utc).isoformat())
        if kind == "hyperopt":
            _state.update(epochs_requested=item["epochs"], workers=item["workers"])
    def work():
        try:
            lab.common.RESEARCH_DIR = lab.DATA
            lab.common.LOCK_PATH = lab.DATA / "research.lock"
            with lab.common.research_lock():
                coverage(item)
                with _guard:
                    _state.update(status="running", phase="simulation", started_at=datetime.now(timezone.utc).isoformat())
                result = runner(item)
            with _guard:
                _clock["finished"] = time.monotonic()
                _state.update(status="completed", phase="finished", experiment_id=result["id"], finished_at=datetime.now(timezone.utc).isoformat())
        except Exception as exc:
            with _guard:
                _clock["finished"] = time.monotonic()
                _state.update(status="failed", phase="finished", finished_at=datetime.now(timezone.utc).isoformat(), error=str(exc) if isinstance(exc, (ValueError,lab.common.ResearchError)) else type(exc).__name__)
    try:
        threading.Thread(target=work, daemon=True).start()
    except Exception:
        with _guard:
            _clock["finished"] = time.monotonic()
            _state.update(status="failed", phase="finished", error="Worker unavailable")
        raise
    return status()
