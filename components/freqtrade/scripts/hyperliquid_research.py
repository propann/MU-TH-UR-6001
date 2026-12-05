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
            "--backtest-directory",str(out)])
        report, payload=common.backtest_report(out,item["strategy"])
        item.update(status="completed",metrics=common.backtest_metrics(payload,item["strategy"]),
                    report_sha256=common.sha256(report),report=report.name)
    except (OSError,ValueError,subprocess.SubprocessError,common.ResearchError) as exc:
        item.update(status="failed",error=type(exc).__name__)
        raise
    finally:
        record(item)
    return item

def download(item):
    """Fetch public Hyperliquid history; reject gaps rather than synthesize data."""
    import pandas as pd
    import requests

    start, end = [pd.Timestamp(datetime.strptime(x, "%Y%m%d"), tz="UTC")
                  for x in item["timerange"].split("-")]
    start -= pd.Timedelta(hours=60)
    if end > pd.Timestamp.now(tz="UTC") or start < pd.Timestamp.now(tz="UTC") - pd.Timedelta(minutes=15*5000):
        raise common.ResearchError("Période hors fenêtre publique des 5000 bougies 15m (chauffe incluse)")
    directory = DATA / "data" / "hyperliquid" / "futures"
    directory.mkdir(parents=True, exist_ok=True)
    columns = ["date", "open", "high", "low", "close", "volume"]

    def ms(t):
        return int(t.timestamp()*1000)

    def request(payload):
        response = requests.post("https://api.hyperliquid.xyz/info", json=payload, timeout=60)
        response.raise_for_status()
        rows = response.json()
        if not isinstance(rows, list) or not rows:
            raise common.ResearchError("Réponse historique Hyperliquid vide ou invalide")
        return rows

    def validate(df, freq):
        df = df[columns].sort_values("date").reset_index(drop=True)
        expected = pd.date_range(start, end, freq=freq, inclusive="left")
        if not pd.DatetimeIndex(df.date).equals(expected):
            raise common.ResearchError(f"Historique incomplet ou dupliqué : {freq}")
        if not all(math.isfinite(x) for col in columns[1:] for x in df[col]):
            raise common.ResearchError("Valeurs historiques non finies")
        return df

    pending = []
    for pair in item["pairs"]:
        coin = pair.split("/")[0]
        stem = pair.replace("/", "_").replace(":", "_")
        for tf, freq in (("15m", "15min"), ("1h", "1h")):
            rows = request({"type":"candleSnapshot","req":{"coin":coin,"interval":tf,
                            "startTime":ms(start),"endTime":ms(end)-1}})
            df = pd.DataFrame(rows).rename(columns={"t":"date","o":"open","h":"high",
                        "l":"low","c":"close","v":"volume"})[columns]
            df["date"] = pd.to_datetime(df.date, unit="ms", utc=True)
            for col in columns[1:]:
                df[col] = df[col].astype(float)
            if ((df.low <= 0) | (df.volume < 0) | (df.high < df[["open","close","low"]].max(axis=1)) |
                    (df.low > df[["open","close"]].min(axis=1))).any():
                raise common.ResearchError("Bougies OHLCV incohérentes")
            pending.append((directory / f"{stem}-{tf}-futures.feather", validate(df, freq)))
        rows = []
        cursor = ms(start)
        while cursor < ms(end):
            batch = request({"type":"fundingHistory","coin":coin,"startTime":cursor,"endTime":ms(end)-1})
            rows.extend(batch)
            next_cursor = max(int(x["time"]) for x in batch)+1
            if next_cursor <= cursor:
                raise common.ResearchError("Pagination funding bloquée")
            cursor = next_cursor
            if len(batch) < 500 or cursor >= ms(end)-3600000:
                break
        df = pd.DataFrame(rows)
        df["date"] = pd.to_datetime(df.time, unit="ms", utc=True).dt.floor("h")
        for col in columns[1:5]:
            df[col] = df.fundingRate.astype(float)
        df["volume"] = 0.0
        pending.append((directory / f"{stem}-1h-funding_rate.feather", validate(df, "1h")))
    # Validate all requested series before writing, preserve earlier local candles.
    for path, df in pending:
        if path.exists():
            df = pd.concat([pd.read_feather(path), df], ignore_index=True)
            df = df.drop_duplicates("date", keep="last").sort_values("date").reset_index(drop=True)
        temporary = path.with_suffix(".tmp")
        df.to_feather(temporary)
        temporary.replace(path)
        print(f"OK {path.name}: {len(df)} lignes")

def inventory():
    """Read-only inventory of local research datasets, with actual coverage."""
    import pandas as pd
    directory = DATA / "data" / "hyperliquid" / "futures"
    result = []
    for pair in PAIRS:
        stem = pair.replace("/", "_").replace(":", "_")
        for tf, kind, minutes in (("15m","futures",15), ("1h","futures",60), ("1h","funding_rate",60)):
            path = directory / f"{stem}-{tf}-{kind}.feather"
            entry = {"pair":pair,"timeframe":tf,"kind":kind,"status":"missing"}
            if path.is_file():
                try:
                    df = pd.read_feather(path)
                    dates = pd.to_datetime(df["date"], utc=True)
                    delta = dates.diff().dropna()
                    values = df[["open","high","low","close","volume"]]
                    finite = all(math.isfinite(float(x)) for col in values for x in values[col])
                    valid = bool(len(df) and dates.notna().all() and not dates.duplicated().any()
                                 and delta.eq(pd.Timedelta(minutes=minutes)).all() and finite)
                    entry.update(status="complete" if valid else "invalid", rows=len(df),
                                 start=dates.min().isoformat() if len(df) else None,
                                 end=dates.max().isoformat() if len(df) else None,
                                 sha256=common.sha256(path), bytes=path.stat().st_size)
                except (ValueError, KeyError, OSError, TypeError) as exc:
                    entry.update(status="unreadable",error=type(exc).__name__)
            result.append(entry)
    return result

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest="action",required=True)
    sub.add_parser("history")
    sub.add_parser("inventory")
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
    if args.action=="inventory":
        with common.research_lock():
            print(json.dumps(inventory(),indent=2,allow_nan=False))
        return
    if args.action=="history":
        print(json.dumps(history(),indent=2));return
    if args.action=="doctor":
        command(["--version"],60);return
    item=plan(args.strategy,args.timerange,args.fee,args.pairs)
    if args.action=="plan":
        print(json.dumps(item,indent=2));return
    with common.research_lock():
        if args.action=="download":
            download(item)
        else:
            print(json.dumps(run(item),indent=2))

if __name__=="__main__":
    main()
