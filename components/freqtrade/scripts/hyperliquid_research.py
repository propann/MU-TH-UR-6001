"""Local Hyperliquid research CLI, using vetted strategies and no trading credentials."""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import sqlite3
import subprocess
import uuid
from datetime import datetime, timezone
from pathlib import Path

import researchctl as common

ROOT = Path("/opt/quant")
DATA = Path("/freqtrade/user_data")
CONFIG = ROOT / "config_examples/quantcore.hyperliquid.research.json"
STRATEGIES = {"IchiV1Research", "QuantCoreBaseline"}
PAIRS = ("BTC/USDC:USDC", "ETH/USDC:USDC", "SOL/USDC:USDC", "LINK/USDC:USDC", "AVAX/USDC:USDC")

def validate_range(value):
    common.validate_timerange(value)
    if "-" not in value:
        raise common.ResearchError("Période fermée obligatoire")
    start, end = [datetime.strptime(x, "%Y%m%d").date() for x in value.split("-")]
    if end > datetime.now(timezone.utc).date() or not 1 <= (end-start).days <= 366:
        raise common.ResearchError("Période historique de 1 à 366 jours obligatoire")
    return value

def plan(strategy, timerange, fee, pairs):
    if strategy not in STRATEGIES or not math.isfinite(fee) or not 0 <= fee <= .01:
        raise common.ResearchError("Stratégie ou frais invalides")
    if not pairs or len(set(pairs)) != len(pairs) or any(p not in PAIRS for p in pairs):
        raise common.ResearchError("Paires invalides")
    return {"exchange":"hyperliquid","strategy":strategy,"timerange":validate_range(timerange),
        "timeframe":"15m","fee_per_side":fee,"pairs":list(pairs),"wallet_usdc":1000,
        "strategy_sha256":common.sha256(ROOT / "strategies" / (strategy+".py")),
        "config_sha256":common.sha256(CONFIG),"status":"planned"}

def command(args, timeout=1800):
    # Explicitly drop any inherited Freqtrade overrides.
    env = {k:v for k,v in os.environ.items() if not k.startswith("FREQTRADE__")}
    subprocess.run(["freqtrade", *args], env=env, check=True, timeout=timeout)

def record(item):
    with sqlite3.connect(DATA / "experiments.sqlite3") as db:
        db.execute("CREATE TABLE IF NOT EXISTS experiments (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, payload TEXT NOT NULL)")
        db.execute("INSERT OR REPLACE INTO experiments VALUES (?, ?, ?)",
                   (item["id"],item["created_at"],json.dumps(item,allow_nan=False)))

def history():
    path=DATA / "experiments.sqlite3"
    if not path.exists():
        return []
    with sqlite3.connect(path) as db:
        return [json.loads(row[0]) for row in db.execute("SELECT payload FROM experiments ORDER BY created_at DESC LIMIT 100")]

def run(item):
    item=dict(item,id=uuid.uuid4().hex,created_at=datetime.now(timezone.utc).isoformat(),status="running")
    out=DATA / "experiments" / item["id"]
    out.mkdir(parents=True,exist_ok=False)
    record(item)
    try:
        command(["backtesting","--config",str(CONFIG),"--userdir",str(DATA),
            "--strategy-path",str(ROOT / "strategies"),"--strategy",item["strategy"],
            "--timeframe",item["timeframe"],"--timerange",item["timerange"],
            "--pairs",*item["pairs"],"--fee",str(item["fee_per_side"]),
            "--enable-protections","--cache","none","--export","trades",
            "--export-filename",str(out / "backtest.json")])
        report, payload=common.backtest_report(out,item["strategy"])
        item.update(status="completed",metrics=common.backtest_metrics(payload,item["strategy"]),
                    report_sha256=common.sha256(report),report=report.name)
    except (OSError,ValueError,subprocess.SubprocessError,common.ResearchError) as exc:
        item.update(status="failed",error=type(exc).__name__)
        raise
    finally:
        record(item)
    return item

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest="action",required=True)
    sub.add_parser("history")
    sub.add_parser("doctor")
    for action in ("plan","download","backtest"):
        p=sub.add_parser(action)
        p.add_argument("--timerange",required=True)
        p.add_argument("--strategy",choices=sorted(STRATEGIES),default="IchiV1Research")
        p.add_argument("--fee",type=float,required=True)
        p.add_argument("--pairs",nargs="+",choices=PAIRS,default=list(PAIRS))
    args=parser.parse_args()
    DATA.mkdir(parents=True,exist_ok=True)
    common.RESEARCH_DIR=DATA
    common.LOCK_PATH=DATA / "research.lock"
    if args.action=="history":
        print(json.dumps(history(),indent=2));return
    if args.action=="doctor":
        command(["--version"],60);return
    item=plan(args.strategy,args.timerange,args.fee,args.pairs)
    if args.action=="plan":
        print(json.dumps(item,indent=2));return
    with common.research_lock():
        if args.action=="download":
            command(["download-data","--config",str(CONFIG),"--userdir",str(DATA),
                     "--timerange",item["timerange"],"--pairs",*item["pairs"],"--timeframes","15m"])
        else:
            print(json.dumps(run(item),indent=2))

if __name__=="__main__":
    main()
