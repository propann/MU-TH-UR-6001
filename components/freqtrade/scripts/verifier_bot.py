#!/usr/bin/env python3
"""État filtré du moteur et inventaire statique, sans mutation ni ordre."""
import argparse
import json
import os
import subprocess
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

INSPECT = r'''
import ast,base64,hashlib,json,os,urllib.request
from pathlib import Path
http=urllib.request.build_opener(urllib.request.ProxyHandler({}))
auth=base64.b64encode((os.environ['FREQTRADE__API_SERVER__USERNAME']+':'+os.environ['FREQTRADE__API_SERVER__PASSWORD']).encode()).decode()
q=urllib.request.Request('http://127.0.0.1:8080/api/v1/token/login',data=b'',headers={'Authorization':'Basic '+auth})
with http.open(q,timeout=10) as response:token=json.load(response)['access_token']
def read(path):
 q=urllib.request.Request('http://127.0.0.1:8080/api/v1/'+path,headers={'Authorization':'Bearer '+token})
 with http.open(q,timeout=10) as response:return json.load(response)
c=read('show_config')
allowed=['exchange','dry_run','state','strategy','timeframe','trading_mode','margin_mode','stake_currency','stake_amount','max_open_trades','force_entry_enable','stoploss','trailing_stop']
result={'engine':{k:c.get(k) for k in allowed if isinstance(c.get(k),(str,bool,int,float))},'open_trades':len(read('status'))}
try:
 balances=read('balance')
 result['balances']=[{k:item[k] for k in ['currency','balance','free','used'] if isinstance(item.get(k),(str,int,float))} for item in balances.get('currencies',[]) if item.get('currency')==c.get('stake_currency')]
except Exception:result['balance_unavailable']=True
records=[]
for path in sorted(Path('/freqtrade/user_data/strategies').rglob('*.py')):
 if any(p.startswith('.') or p=='__pycache__' for p in path.parts):continue
 try:
  data=path.read_bytes();tree=ast.parse(data)
  for cls in tree.body:
   if not isinstance(cls,ast.ClassDef):continue
   if not any(isinstance(base,ast.Name) and base.id=='IStrategy' for base in cls.bases):continue
   record={'class':cls.name,'file':path.name,'sha256':hashlib.sha256(data).hexdigest()}
   for node in cls.body:
    if isinstance(node,(ast.Assign,ast.AnnAssign)):
     for target in (node.targets if isinstance(node,ast.Assign) else [node.target]):
      if isinstance(target,ast.Name) and target.id in ['timeframe','can_short','INTERFACE_VERSION','stoploss','startup_candle_count','order_types']:
       try:record[target.id]=ast.literal_eval(node.value)
       except (ValueError,TypeError):pass
   records.append(record)
 except Exception:records.append({'file':path.name,'error':'lecture ou syntaxe non validée'})
result['strategies']=records
print(json.dumps(result))
'''


def public_report(payload):
    """Une liste blanche empêche les champs privés supplémentaires de sortir."""
    engine = payload.get("engine", {})
    fields = ["exchange","dry_run","state","strategy","timeframe","trading_mode","margin_mode","stake_currency","stake_amount","max_open_trades","force_entry_enable","stoploss","trailing_stop"]
    records=[]
    for item in payload.get("strategies",[]):
        record={k:item[k] for k in ["class","file","sha256","timeframe","can_short","INTERFACE_VERSION","stoploss","startup_candle_count","error"] if isinstance(item.get(k),(str,bool,int,float))}
        orders=item.get("order_types",{})
        if isinstance(orders,dict):
            record["order_types"]={k:orders[k] for k in ["entry","exit","stoploss","stoploss_on_exchange"] if isinstance(orders.get(k),(str,bool))}
        records.append(record)
    balances=[]
    for item in payload.get("balances",[]):
        balance={k:item[k] for k in ["balance","free","used"] if isinstance(item.get(k),(int,float))}
        if isinstance(item.get("currency"),str):balance["currency"]=item["currency"]
        balances.append(balance)
    return {"engine":{k:engine[k] for k in fields if isinstance(engine.get(k),(str,bool,int,float))},
            "open_trades":int(payload.get("open_trades",0)),
            "strategies":records, "balances":balances,
            "balance_unavailable":payload.get("balance_unavailable",False)}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine",default="quantapex-freqtrade-core")
    args=parser.parse_args()
    result=subprocess.run(["docker","exec",args.engine,"python","-c",INSPECT],capture_output=True,text=True,timeout=70)
    if result.returncode:
        raise RuntimeError("Lecture du moteur impossible : Docker, API ou authentification. Aucun service modifié.")
    report=public_report(json.loads(result.stdout))
    report["checked_at_utc"]=datetime.now(timezone.utc).isoformat()
    directory=Path.home()/".superia/audits"
    directory.mkdir(parents=True,exist_ok=True,mode=0o700)
    target=directory/("bot-check-"+uuid.uuid4().hex+".json")
    fd=os.open(target,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(fd,"w") as stream:json.dump(report,stream,indent=2);stream.write("\n")
    print(json.dumps(report["engine"],ensure_ascii=False,indent=2))
    print("Trades ouverts :",report["open_trades"])
    print("Stratégies présentes dans le conteneur :",len(report["strategies"]))
    print("Solde :", "SIMULÉ" if report["engine"].get("dry_run") is True else "COMPTE RÉEL" if report["engine"].get("dry_run") is False else "MODE INCONNU")
    print("Rapport local filtré :",target)
    return 0


if __name__ == "__main__":
    try:raise SystemExit(main())
    except RuntimeError as error:print(str(error),file=sys.stderr);raise SystemExit(1)
    except Exception:print("Diagnostic interrompu ; aucun détail privé affiché et aucun ordre envoyé.",file=sys.stderr);raise SystemExit(1)
