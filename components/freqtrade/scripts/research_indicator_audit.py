"""Audit vetted strategies on actual local candles, without trading or fitting."""
import argparse
import importlib
import json
import sys

import numpy as np
import pandas as pd
import hyperliquid_research as lab

def audit(strategy_name, pair):
    sys.path.insert(0, str(lab.ROOT / "strategies"))
    strategy = getattr(importlib.import_module(strategy_name), strategy_name)({})
    stem = pair.replace("/", "_").replace(":", "_")
    path = lab.DATA / "data" / "hyperliquid" / "futures" / f"{stem}-15m-futures.feather"
    source = pd.read_feather(path)
    source = source.sort_values("date").reset_index(drop=True)
    metadata = {"pair": pair}
    warmup = int(strategy.startup_candle_count)
    if len(source) < warmup + 100:
        raise ValueError("Insufficient candles for indicator audit")
    full = strategy.populate_indicators(source.copy(deep=True), metadata)
    cutoff = len(source) * 3 // 4
    prefix = strategy.populate_indicators(source.iloc[:cutoff].copy(deep=True), metadata)
    preserved = len(full) == len(source) and all(c in full and full[c].equals(source[c]) for c in source)
    columns = []
    for name in sorted(set(full.columns) - set(source.columns)):
        a = full[name].iloc[warmup:cutoff].reset_index(drop=True)
        b = prefix[name].iloc[warmup:cutoff].reset_index(drop=True) if name in prefix else None
        values = full[name].iloc[warmup:]
        numeric = pd.api.types.is_numeric_dtype(values)
        if b is None:
            prefix_ok = False
        elif numeric:
            prefix_ok = bool(np.allclose(a.to_numpy(dtype=float), b.to_numpy(dtype=float),
                                        rtol=1e-8, atol=1e-10, equal_nan=True))
        else:
            prefix_ok = a.equals(b)
        columns.append({"name":name, "missing_after_warmup":int(values.isna().sum()),
                        "infinite_after_warmup":int(np.isinf(values.to_numpy(dtype=float)).sum()) if numeric else None,
                        "prefix_stable":prefix_ok})
    return {"strategy":strategy_name,"pair":pair,"rows":len(source),"warmup":warmup,
            "dataset_sha256":lab.common.sha256(path),
            "strategy_sha256":lab.common.sha256(lab.ROOT / "strategies" / (strategy_name + ".py")),
            "ohlcv_preserved":preserved,"indicators":columns,
            "limitations":["Prefix test at one cutoff only; not a complete lookahead or recursive analysis.",
                           "Does not verify formulas against an independent implementation."]}

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--strategy", choices=sorted(lab.STRATEGIES), default="IchiV1Research")
    parser.add_argument("--pair", choices=lab.PAIRS, default=lab.PAIRS[0])
    args = parser.parse_args()
    print(json.dumps(audit(args.strategy, args.pair), indent=2, allow_nan=False))
