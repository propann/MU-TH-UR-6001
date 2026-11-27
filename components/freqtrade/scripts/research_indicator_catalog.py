"""Read-only TA-Lib catalogue and bounded OHLCV indicator evaluation."""
import math
import threading
import hyperliquid_research as lab

_gate = threading.Lock()
MAX_CANDLES = 5000
OHLCV = {"open","high","low","close","volume"}

def _library():
    import talib
    from talib import abstract
    return talib, abstract

def catalogue():
    talib, abstract = _library()
    items = []
    for group, names in sorted(talib.get_function_groups().items()):
        for name in sorted(names):
            f = abstract.Function(name)
            info = f.info
            inputs = []
            for value in info["input_names"].values():
                inputs.extend([value] if isinstance(value,str) else value)
            items.append({"name":name,"group":group,"description":info["display_name"],
                          "inputs":inputs,"outputs":list(info["output_names"]),
                          "parameters":dict(f.parameters),"lookback":int(f.lookback),
                          "supported":set(inputs).issubset(OHLCV)})
    return {"library":"TA-Lib","version":talib.__version__,"indicators":items,
            "limitations":["Paramètres par défaut uniquement. Aucun indicateur personnalisé exécuté.",
                           "Disponibilité ne signifie pas validation mathématique indépendante."]}

def evaluate(pair, name):
    if pair not in lab.PAIRS:
        raise ValueError("Invalid pair")
    talib, abstract = _library()
    if name not in talib.get_functions():
        raise ValueError("Unknown indicator")
    f = abstract.Function(name)
    inputs = []
    for value in f.info["input_names"].values():
        inputs.extend([value] if isinstance(value,str) else value)
    if not set(inputs).issubset(OHLCV):
        raise ValueError("Unsupported input")
    if not _gate.acquire(blocking=False):
        raise BlockingIOError("Indicator calculation active")
    try:
        import numpy as np
        import pandas as pd
        stem = pair.replace("/","_").replace(":","_")
        path = lab.DATA / "data" / "hyperliquid" / "futures" / f"{stem}-15m-futures.feather"
        # Feather column projection; reject oversized input files before loading.
        if path.stat().st_size > 32_000_000:
            raise ValueError("Dataset too large for interactive calculation")
        source = pd.read_feather(path,columns=["date","open","high","low","close","volume"])
        source = source.sort_values("date").tail(MAX_CANDLES).reset_index(drop=True)
        dates = pd.to_datetime(source.date,utc=True)
        if dates.isna().any() or dates.duplicated().any() or not dates.diff().dropna().eq(pd.Timedelta(minutes=15)).all():
            raise ValueError("Discontinuous candles")
        values = {k:source[k].to_numpy(dtype=float) for k in OHLCV}
        if not all(np.isfinite(v).all() for v in values.values()):
            raise ValueError("Non-finite candles")
        lookback = int(f.lookback)
        if len(source) < max(lookback+20, 40):
            raise ValueError("Insufficient candles")
        names = list(f.output_names)
        def calculate(data):
            result = f(data)
            arrays = result if isinstance(result,(tuple,list)) else [result]
            if len(arrays)!=len(names) or any(np.asarray(a).shape != (len(data["close"]),) for a in arrays):
                raise ValueError("Unexpected indicator shape")
            return [np.asarray(a,dtype=float) for a in arrays]
        full = calculate(values)
        cutoff = len(source)*3//4
        prefix = calculate({k:v[:cutoff] for k,v in values.items()})
        audit = []
        for label,a,b in zip(names,full,prefix):
            tail=a[lookback:]
            audit.append({"output":label,"missing":int(np.isnan(tail).sum()),"infinite":int(np.isinf(tail).sum()),
                          "prefix_stable":bool(cutoff>lookback and np.allclose(a[lookback:cutoff],b[lookback:],equal_nan=True,rtol=1e-8,atol=1e-10))})
        def clean(v):
            return float(v) if math.isfinite(float(v)) else None
        rows=[{"date":dates.iloc[i].isoformat(),"close":clean(values["close"][i]),
               "values":{k:clean(a[i]) for k,a in zip(names,full)}} for i in range(max(0,len(source)-400),len(source))]
        return {"pair":pair,"indicator":name,"parameters":dict(f.parameters),"lookback":lookback,
                "candles_used":len(source),"outputs":names,"audit":audit,"rows":rows,
                "limitations":["Calcul TA-Lib natif, pas une preuve indépendante de formule.",
                               "Test de préfixe à une seule coupure, historique plafonné à 5000 bougies."]}
    finally:
        _gate.release()
