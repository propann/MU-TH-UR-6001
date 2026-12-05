"""Bounded causal indicator graph; no user code, orders or strategy writes."""
import re
import hashlib
import json
import numpy as np
import pandas as pd
import research_indicator_catalog as catalog

TRANSFORMS = {"return", "difference", "log", "zscore"}
FUNCTIONS = {"SMA","EMA","WMA","RSI","ROC","MOM","STDDEV","BBANDS","MACD","DEMA","TEMA"}
MAX_NODES = 8

def compile_graph(nodes):
    if not isinstance(nodes,list) or not 1<=len(nodes)<=MAX_NODES:
        raise ValueError("Expected 1 to 8 nodes")
    available = set(catalog.OHLCV)
    compiled = []
    _, abstract = catalog._library()
    for node in nodes:
        if not isinstance(node,dict) or set(node)!={"id","op","input","parameters"}:
            raise ValueError("Invalid node")
        id,op,source,params = (node[k] for k in ("id","op","input","parameters"))
        if not isinstance(id,str) or not re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_]{0,23}",id) or id in available or any(n[0]==id for n in compiled):
            raise ValueError("Invalid or duplicate node id")
        if not isinstance(source,str) or source not in available:
            raise ValueError("Unknown input, forward reference or cycle")
        if not isinstance(op,str) or not isinstance(params,dict):
            raise ValueError("Invalid operation")
        if op in TRANSFORMS:
            if op=="zscore":
                if set(params)!={"period"} or type(params["period"]) is not int or not 2<=params["period"]<=500:
                    raise ValueError("Invalid zscore period")
            elif params:
                raise ValueError("Unexpected transform parameters")
            outputs=["value"]
        elif op in FUNCTIONS:
            f=abstract.Function(op)
            catalog.configure(f,params)
            outputs=list(f.output_names)
        else:
            raise ValueError("Unsupported operation")
        compiled.append((id,op,source,params,outputs))
        available.update(id+"."+k for k in outputs)
    return compiled

def execute(values, graph):
    data={k:np.asarray(v,dtype=float) for k,v in values.items()}
    for id,op,source,params,outputs in graph:
        a=data[source]
        # Never fill invalid data. Native functions are restarted only on contiguous finite segments.
        out=[np.full(len(a),np.nan) for _ in outputs]
        valid=np.isfinite(a)
        edges=np.flatnonzero(np.diff(np.r_[False,valid,False]))
        for start,end in zip(edges[::2],edges[1::2]):
            segment=a[start:end]
            if op in TRANSFORMS:
                s=pd.Series(segment)
                with np.errstate(divide="ignore",invalid="ignore",over="ignore"):
                    if op=="return": result=s.pct_change(fill_method=None)
                    elif op=="difference": result=s.diff()
                    elif op=="log": result=np.log(s.where(s>0))
                    else:
                        rolling=s.rolling(params["period"])
                        result=(s-rolling.mean())/rolling.std(ddof=0).replace(0,np.nan)
                arrays=[np.asarray(result,dtype=float)]
            else:
                _,abstract=catalog._library()
                f=abstract.Function(op)
                catalog.configure(f,params)
                if len(segment)<=f.lookback: continue
                result=f({"close":segment})
                arrays=result if isinstance(result,(tuple,list)) else [result]
            if len(arrays)!=len(outputs): raise ValueError("Unexpected outputs")
            for target,arr in zip(out,arrays):
                target[start:end]=arr
        for key,arr in zip(outputs,out):
            data[id+"."+key]=arr
    return {k:v for k,v in data.items() if k not in values}

def evaluate(pair,nodes):
    if pair not in catalog.lab.PAIRS: raise ValueError("Unknown pair")
    graph=compile_graph(nodes)
    if not catalog._gate.acquire(blocking=False): raise BlockingIOError("Indicator calculation active")
    try:
        stem=pair.replace("/","_").replace(":","_")
        path=catalog.lab.DATA/"data"/"hyperliquid"/"futures"/f"{stem}-15m-futures.feather"
        if path.stat().st_size>32_000_000: raise ValueError("Dataset too large")
        frame=pd.read_feather(path,columns=["date",*sorted(catalog.OHLCV)]).sort_values("date").tail(catalog.MAX_CANDLES).reset_index(drop=True)
        dates=pd.to_datetime(frame.date,utc=True)
        if len(frame)<40 or dates.isna().any() or not dates.diff().dropna().eq(pd.Timedelta(minutes=15)).all():
            raise ValueError("Insufficient or discontinuous candles")
        values={k:frame[k].to_numpy(dtype=float) for k in catalog.OHLCV}
        if not all(np.isfinite(v).all() for v in values.values()): raise ValueError("Invalid candles")
        full=execute(values,graph)
        cut=len(frame)*3//4
        prefix=execute({k:v[:cut] for k,v in values.items()},graph)
        audit=[]
        for k,a in full.items():
            finite=np.flatnonzero(np.isfinite(a))
            first=int(finite[0]) if len(finite) else None
            audit.append({"output":k,"first_valid":first,"missing":int(np.isnan(a[first:]).sum()) if first is not None else len(a),
                          "infinite":int(np.isinf(a).sum()),"prefix_stable":bool(first is not None and first<cut and np.allclose(a[:cut],prefix[k],equal_nan=True,rtol=1e-8,atol=1e-10))})
        def clean(v): return float(v) if np.isfinite(v) else None
        rows=[{"date":dates.iloc[i].isoformat(),"values":{k:clean(a[i]) for k,a in full.items()}} for i in range(max(0,len(frame)-400),len(frame))]
        return {"pair":pair,"nodes":nodes,"outputs":list(full),"audit":audit,"rows":rows,
                "candles_used":len(frame),"dataset_sha256":catalog.lab.common.sha256(path),
                "graph_sha256":hashlib.sha256(json.dumps(nodes,sort_keys=True,separators=(",",":"),allow_nan=False).encode()).hexdigest(),
                "limitations":["Ordered graph only; one input per node; no future data or custom code.","One prefix cutoff; not a full lookahead audit."]}
    finally:
        catalog._gate.release()
