"""Read-only comparison of hash-verified local Freqtrade reports."""
import math
import re
from datetime import datetime, timezone
from pathlib import Path
import hyperliquid_research as lab

def finite(value):
    if type(value) not in (int, float) or not math.isfinite(value):
        raise ValueError("Invalid numeric report field")
    return float(value)

def summarize(item, report):
    data = report["strategy"][item["strategy"]]
    trades = data["trades"]
    if not isinstance(trades, list) or len(trades) > 200000:
        raise ValueError("Invalid trade list")
    if len(trades) != item["metrics"]["total_trades"]:
        raise ValueError("Trade count mismatch")
    initial = finite(item["wallet_usdc"])
    if initial <= 0:
        raise ValueError("Invalid starting capital")
    daily = {}
    per_pair = {}
    for trade in trades:
        stamp = datetime.fromisoformat(trade["close_date"].replace("Z", "+00:00"))
        if stamp.tzinfo is None:
            raise ValueError("Missing timezone")
        date = stamp.astimezone(timezone.utc).date().isoformat()
        pnl = finite(trade["profit_abs"])
        pair = trade["pair"]
        if pair not in item["pairs"]:
            raise ValueError("Unexpected pair")
        daily[date] = daily.get(date, 0.0) + pnl
        row = per_pair.setdefault(pair, {"pair":pair,"trades":0,"profit_abs":0.0})
        row["trades"] += 1
        row["profit_abs"] += pnl
    total = sum(daily.values())
    if not math.isclose(total / initial, finite(item["metrics"]["profit_total"]), rel_tol=1e-6, abs_tol=1e-6):
        raise ValueError("Report profit mismatch")
    cumulative = 0.0
    curve = []
    for day, pnl in sorted(daily.items()):
        cumulative += pnl
        curve.append({"date":day,"profit_abs":cumulative,"return_pct":100*cumulative/initial})
    return {"id":item["id"],"strategy":item["strategy"],"timerange":item["timerange"],
            "pairs":item["pairs"],"fee_per_side":item["fee_per_side"],"wallet_usdc":initial,
            "strategy_sha256":item.get("strategy_sha256"),"config_sha256":item.get("config_sha256"),
            "metrics":item["metrics"],"curve":curve,"per_pair":sorted(per_pair.values(),key=lambda x:x["pair"])}

def compare(ids):
    if not 1 <= len(ids) <= 4 or len(set(ids)) != len(ids) or any(not re.fullmatch(r"[a-f0-9]{32}",x) for x in ids):
        raise ValueError("Select one to four unique experiment IDs")
    registry = {x["id"]:x for x in lab.history()}
    results = []
    for id in ids:
        item = registry.get(id)
        if not item or item.get("status") != "completed":
            raise ValueError("Completed experiment unavailable")
        root = (lab.DATA / "experiments" / id).resolve()
        if root.parent != (lab.DATA / "experiments").resolve():
            raise ValueError("Invalid experiment directory")
        name = item["report"]
        if not isinstance(name,str) or Path(name).name != name or Path(name).suffix not in (".zip",".json"):
            raise ValueError("Invalid report name")
        expected = root / name
        if expected.is_symlink() or not expected.is_file() or expected.stat().st_size > 100_000_000:
            raise ValueError("Report unavailable")
        if lab.common.sha256(expected) != item["report_sha256"]:
            raise ValueError("Report integrity mismatch")
        path, report = lab.common.backtest_report(root,item["strategy"])
        if path != expected:
            raise ValueError("Unexpected report")
        results.append(summarize(item, report))
    keys = ("timerange","pairs","fee_per_side","wallet_usdc","config_sha256")
    comparable = all(all(r[k] == results[0][k] for k in keys) for r in results[1:])
    return {"experiments":results,"same_conditions":comparable,
            "limitations":["Courbe de profits réalisés par date UTC de clôture, pas une equity mark-to-market.",
                           "Les données historiques ne sont pas figées par les anciens rapports ; aucune preuve de données identiques."]}
