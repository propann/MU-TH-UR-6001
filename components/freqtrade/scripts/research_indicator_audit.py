"""Audit vetted strategies on actual local candles, without trading or fitting."""
import argparse
import importlib
import json
import sys

import numpy as np
import pandas as pd
import hyperliquid_research as lab

def ichi_reference(source):
    """Independent scalar reference for the IchiV1 indicator calculations."""
    o,h,l,c,v = (source[k].to_numpy(dtype=float) for k in ("open","high","low","close","volume"))
    n=len(source)
    def empty(): return np.full(n,np.nan)
    def midpoint(period):
        out=empty()
        for i in range(period-1,n):
            out[i]=(max(h[i-period+1:i+1])+min(l[i-period+1:i+1]))/2
        return out
    def ema(values,period):
        out=empty()
        if n>=period:
            out[period-1]=sum(values[:period])/period
            for i in range(period,n):
                out[i]=out[i-1]+2/(period+1)*(values[i]-out[i-1])
        return out
    ha=(o+h+l+c)/4
    ha_open=empty()
    if n:
        ha_open[0]=(o[0]+c[0])/2
        for i in range(1,n): ha_open[i]=(ha_open[i-1]+ha[i-1])/2
    fast,slow=ema(ha,30),ema(ha,120)
    strength=fast/slow
    gain=empty();gain[1:]=strength[1:]/strength[:-1]
    tenkan,kijun=midpoint(20),midpoint(60)
    a,b=empty(),empty()
    a[30:]=((tenkan+kijun)/2)[:-30]
    b[30:]=midpoint(120)[:-30]
    volume=empty()
    for i in range(19,n): volume[i]=sum(v[i-19:i+1])/20
    # Wilder smoothing, with TA-Lib-compatible initial windows.
    tr=empty();plus=np.zeros(n);minus=np.zeros(n)
    for i in range(1,n):
        tr[i]=max(h[i]-l[i],abs(h[i]-c[i-1]),abs(l[i]-c[i-1]))
        up,down=h[i]-h[i-1],l[i-1]-l[i]
        plus[i]=up if up>down and up>0 else 0
        minus[i]=down if down>up and down>0 else 0
    p=14
    atr,rsi,adx,dx=empty(),empty(),empty(),empty()
    if n>p:
        atr[p]=sum(tr[1:p+1])/p
        changes=np.diff(c)
        gains=np.maximum(changes,0);losses=np.maximum(-changes,0)
        ag,al=sum(gains[:p])/p,sum(losses[:p])/p
        rsi[p]=100*ag/(ag+al) if ag+al else 0
        for i in range(p+1,n):
            atr[i]=(atr[i-1]*(p-1)+tr[i])/p
            ag=(ag*(p-1)+gains[i-1])/p
            al=(al*(p-1)+losses[i-1])/p
            rsi[i]=100*ag/(ag+al) if ag+al else 0
        ps,ms=sum(plus[1:p]),sum(minus[1:p])
        for i in range(p,n):
            ps=ps-ps/p+plus[i];ms=ms-ms/p+minus[i]
            dx[i]=100*abs(ps-ms)/(ps+ms) if ps+ms else 0
        if n>=2*p:
            adx[2*p-1]=sum(dx[p:2*p])/p
            for i in range(2*p,n): adx[i]=(adx[i-1]*(p-1)+dx[i])/p
    return dict(adx=adx,atr=atr,rsi=rsi,ha_close=ha,ha_open=ha_open,ema_fast=fast,ema_slow=slow,
                trend_strength=strength,trend_gain=gain,tenkan_sen=tenkan,kijun_sen=kijun,
                senkou_a=a,senkou_b=b,volume_mean_20=volume)

def formula_check(actual,expected,warmup):
    a=np.asarray(actual,dtype=float)[warmup:]
    b=np.asarray(expected,dtype=float)[warmup:]
    valid=np.isfinite(a)&np.isfinite(b)
    ok=bool(len(a) and valid.all() and np.allclose(a,b,rtol=1e-8,atol=1e-10))
    return {"status":"pass" if ok else "fail",
            "compared":int(valid.sum()),
            "max_abs_error":float(np.max(np.abs(a[valid]-b[valid]))) if valid.any() else None}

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
    reference = ichi_reference(source) if strategy_name == 'IchiV1Research' else {}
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
                        "prefix_stable":prefix_ok,
                        "formula_check":formula_check(full[name],reference[name],warmup) if name in reference else {"status":"not_checked"}})
    return {"strategy":strategy_name,"pair":pair,"rows":len(source),"warmup":warmup,
            "dataset_sha256":lab.common.sha256(path),
            "strategy_sha256":lab.common.sha256(lab.ROOT / "strategies" / (strategy_name + ".py")),
            "ohlcv_preserved":preserved,"indicators":columns,
            "limitations":["Prefix test at one cutoff only; not a complete lookahead or recursive analysis.",
                           "Scalar formula references cover IchiV1 indicators only; other strategies are not independently verified."]}

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--strategy", choices=sorted(lab.STRATEGIES), default="IchiV1Research")
    parser.add_argument("--pair", choices=lab.PAIRS, default=lab.PAIRS[0])
    args = parser.parse_args()
    print(json.dumps(audit(args.strategy, args.pair), indent=2, allow_nan=False))
