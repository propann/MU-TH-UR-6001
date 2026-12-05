#!/usr/bin/env python3
"""Check Freqtrade OHLCV Feather files before using them in research.

The check is deliberately read-only.  It reports duplicate timestamps, missing
candles and invalid OHLC/volume values so a backtest cannot silently look more
precise than its data permits.
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

import pandas as pd


TIMEFRAME_SECONDS = {"1m": 60, "5m": 300, "15m": 900, "30m": 1800, "1h": 3600, "4h": 14400, "12h": 43200, "1d": 86400}
NAME = re.compile(r"^(?P<pair>.+)-(?P<timeframe>\d+[mhd])(?:-(?P<kind>futures|funding_rate|mark|index|premiumIndex|spot))?\.feather$")
COLUMNS = ["date", "open", "high", "low", "close", "volume"]


def inspect_frame(frame: pd.DataFrame, timeframe: str, kind: str) -> dict[str, object]:
    if frame.empty or not set(COLUMNS).issubset(frame.columns):
        return {"status": "invalid_schema"}
    dates = pd.to_datetime(frame["date"], utc=True, errors="coerce")
    valid_dates = dates.dropna()
    expected = TIMEFRAME_SECONDS[timeframe]
    step = pd.Timedelta(seconds=expected)
    unique_dates = valid_dates.drop_duplicates().sort_values()
    gaps = unique_dates.diff().dropna()
    missing = int(((gaps[gaps > step] // step) - 1).sum())
    off_grid = int((valid_dates != valid_dates.dt.floor(f"{expected}s")).sum())
    irregular = int((gaps % step != pd.Timedelta(0)).sum())
    unordered = not valid_dates.is_monotonic_increasing
    values = frame[COLUMNS[1:]].apply(pd.to_numeric, errors="coerce")
    finite = values.notna().all(axis=1) & ~values.isin([float("inf"), float("-inf")]).any(axis=1)
    ohlc = values[["open", "high", "low", "close"]]
    invalid_price = (
        (values["high"] < values[["open", "close", "low"]].max(axis=1))
        | (values["low"] > values[["open", "close", "high"]].min(axis=1))
    )
    # Funding and premium index can legitimately be zero or negative.
    if kind not in {"funding_rate", "premiumIndex"}:
        invalid_price |= (ohlc <= 0).any(axis=1)
    checks = {
        "missing_intervals": missing,
        "duplicate_timestamps": int(valid_dates.duplicated().sum()),
        "invalid_price_rows": int(invalid_price.sum()),
        "negative_volume_rows": int((values["volume"] < 0).sum()),
        "invalid_dates": int(dates.isna().sum()),
        "nonfinite_rows": int((~finite).sum()),
        "off_grid_timestamps": off_grid,
        "irregular_intervals": irregular,
        "unordered_timestamps": unordered,
    }
    return {
        "status": "review" if any(checks.values()) else "pass",
        "rows": int(len(frame)),
        "start": valid_dates.min().isoformat() if len(valid_dates) else None,
        "end": valid_dates.max().isoformat() if len(valid_dates) else None,
        **checks,
    }


def inspect(path: Path) -> dict[str, object]:
    match = NAME.fullmatch(path.name)
    if not match or match["timeframe"] not in TIMEFRAME_SECONDS:
        return {"file": path.name, "status": "skipped"}
    kind = match["kind"] or "spot"
    base = {"file": path.name, "pair": match["pair"], "timeframe": match["timeframe"], "kind": kind}
    try:
        frame = pd.read_feather(path, columns=COLUMNS)
        return {**base, **inspect_frame(frame, match["timeframe"], kind)}
    except (OSError, ValueError, KeyError, TypeError) as error:
        return {**base, "status": "unreadable", "message": type(error).__name__}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("data_dir", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    reports = [inspect(path) for path in sorted(args.data_dir.glob("*.feather"))]
    payload = {"schema_version": 1, "reports": reports, "passed": sum(item.get("status") == "pass" for item in reports), "review": sum(item.get("status") not in {"pass", "skipped"} for item in reports)}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    return 0 if payload["passed"] and not payload["review"] else 2


if __name__ == "__main__":
    raise SystemExit(main())
