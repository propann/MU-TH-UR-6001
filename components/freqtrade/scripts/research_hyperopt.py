"""Bounded Hyperopt research runner. Never exports parameters into strategies."""
import json
import os
import subprocess
import uuid
import math
from datetime import datetime, timezone
import hyperliquid_research as lab
import research_jobs as jobs

SPACES = {"buy", "sell", "roi", "stoploss", "trailing"}
LOSSES = {"MultiMetricHyperOptLoss", "SharpeHyperOptLoss", "SortinoHyperOptLoss", "MaxDrawDownHyperOptLoss"}

def validate(body):
    fields = {"epochs", "workers", "spaces", "loss", "seed"}
    if not isinstance(body, dict) or set(body) != fields | {"strategy","timerange","fee","pairs"}:
        raise ValueError("Invalid Hyperopt fields")
    for key, low, high in (("epochs",1,500),("workers",1,2),("seed",1,2147483647)):
        if type(body[key]) is not int or not low <= body[key] <= high:
            raise ValueError("Invalid "+key)
    spaces = body["spaces"]
    if not isinstance(spaces,list) or not spaces or not all(isinstance(x,str) and x in SPACES for x in spaces) or len(set(spaces)) != len(spaces):
        raise ValueError("Invalid spaces")
    if not isinstance(body["loss"],str) or body["loss"] not in LOSSES:
        raise ValueError("Invalid loss")
    return {**jobs.validate({k:v for k,v in body.items() if k not in fields}),
            **{k:body[k] for k in fields}}

def run(item):
    """Call only while holding the common research lock."""
    id = uuid.uuid4().hex
    root = lab.DATA / "hyperopt_studio" / id
    root.mkdir(parents=True,exist_ok=False)
    # Private userdir avoids automatic reuse of another optimization's results.
    # Historical input remains shared, via explicit --datadir.
    (root / "strategies").mkdir()
    record = dict(item,id=id,status="running",created_at=datetime.now(timezone.utc).isoformat())
    def save():
        tmp = root / "run.tmp"
        tmp.write_text(json.dumps(record,allow_nan=False),encoding="utf-8")
        tmp.replace(root / "run.json")
    save()
    args = ["freqtrade","hyperopt","--config",str(lab.CONFIG),
            "--userdir",str(root),"--datadir",str(lab.DATA / "data" / "hyperliquid"),
            "--strategy-path",str(lab.ROOT / "strategies"),"--strategy",item["strategy"],
            "--timeframe",item["timeframe"],"--timerange",item["timerange"],
            "--pairs",*item["pairs"],"--fee",str(item["fee_per_side"]),
            "--epochs",str(item["epochs"]),"-j",str(item["workers"]),
            "--spaces",*item["spaces"],"--hyperopt-loss",item["loss"],
            "--random-state",str(item["seed"]),"--disable-param-export","--enable-protections"]
    env={k:v for k,v in os.environ.items() if not k.startswith("FREQTRADE__")}
    env.update(OPENBLAS_NUM_THREADS="1",OMP_NUM_THREADS="1",MKL_NUM_THREADS="1",NUMEXPR_NUM_THREADS="1")
    try:
        with (root / "output.log").open("w",encoding="utf-8") as log:
            subprocess.run(args,env=env,stdout=log,stderr=subprocess.STDOUT,check=True,timeout=1800)
        files=list((root / "hyperopt_results").glob("*.fthypt"))
        if len(files)!=1:
            raise ValueError("Expected one Hyperopt result")
        record.update(status="completed",report=files[0].name,report_sha256=lab.common.sha256(files[0]))
    except Exception as exc:
        record.update(status="failed",error=type(exc).__name__)
        raise
    finally:
        save()
    return record

def history():
    directory=lab.DATA / "hyperopt_studio"
    if not directory.exists():
        return []
    result=[]
    for path in directory.glob("*/run.json"):
        if path.is_file() and not path.is_symlink() and path.stat().st_size <= 65536:
            try:
                result.append(json.loads(path.read_text(encoding="utf-8")))
            except (OSError,ValueError):
                continue
    return sorted(result,key=lambda x:x.get("created_at",""),reverse=True)[:100]


def result_summary(run_id):
    """Read verified JSON-lines result, never deserialize executable objects."""
    import re
    from pathlib import Path
    if not isinstance(run_id,str) or not re.fullmatch(r"[a-f0-9]{32}",run_id):
        raise ValueError("Invalid Hyperopt ID")
    record = next((r for r in history() if r.get("id")==run_id), None)
    if not record or record.get("status")!="completed":
        raise ValueError("Completed Hyperopt unavailable")
    name=record.get("report")
    if not isinstance(name,str) or Path(name).name!=name or not name.endswith(".fthypt"):
        raise ValueError("Invalid report")
    parent=lab.DATA / "hyperopt_studio" / run_id / "hyperopt_results"
    path=parent / name
    if path.is_symlink() or not path.is_file() or path.resolve().parent!=parent.resolve() or path.stat().st_size>64_000_000:
        raise ValueError("Report unavailable")
    if lab.common.sha256(path)!=record.get("report_sha256"):
        raise ValueError("Report integrity mismatch")
    def number(x):
        return x if type(x) in (int,float) and math.isfinite(x) else None
    rows=[];best=None
    with path.open("rb") as handle:
        while True:
            line=handle.readline(1_000_001)
            if not line: break
            if len(line)>1_000_000 or len(rows)>=500: raise ValueError("Result limit exceeded")
            if not line.strip(): continue
            item=json.loads(line)
            metrics=item.get("results_metrics") or {}
            epoch=item.get("current_epoch")
            loss=number(item.get("loss"))
            if type(epoch) is not int or not 1<=epoch<=500: raise ValueError("Invalid epoch")
            row={"epoch":epoch,"loss":loss,"profit_total":number(metrics.get("profit_total")),"total_trades":number(metrics.get("total_trades")),"max_drawdown_account":number(metrics.get("max_drawdown_account")),"profit_factor":number(metrics.get("profit_factor"))}
            rows.append(row)
            if loss is not None and (best is None or loss<best["loss"]):
                params=item.get("params_dict") or {}
                # Reject nonfinite or exotic values; no parameter export.
                params={k:v for k,v in params.items() if isinstance(k,str) and len(k)<=100 and (type(v) in (str,bool) or number(v) is not None)}
                best={**row,"parameters":params}
    if not rows: raise ValueError("Empty Hyperopt report")
    return {"id":run_id,"strategy":record["strategy"],"timerange":record["timerange"],"epochs_requested":record["epochs"],"epochs_observed":len(rows),"best":best,"rows":rows,"report_sha256":record["report_sha256"],"limitations":["Minimum de la fonction de perte dans ce rapport, pas une validation hors échantillon.","Aucun paramètre appliqué à une stratégie."]}
