"""Local operator CLI. Never enables live trading or starts/reloads the engine."""
import argparse
import getpass
import json
import os
from pathlib import Path
import subprocess
import urllib.request
import base64

from quant_config_stage import ENGINE, docker
from quant_config_transaction import check_candidate, digest, atomic_write
from quant_maintenance import maintenance_gate, require_stopped

API = "http://127.0.0.1:8766/api/v1/"
GATE = Path.home()/".local/state/quant-core/maintenance"

# Replacement occurs inside the existing engine container, as its normal user.
# No production volume is exposed to the HTTP operator.
REPLACE = """
import hashlib, json, os, sys, tempfile
from pathlib import Path
p=Path('/freqtrade/user_data/config.json')
expected=sys.argv[1]
data=sys.stdin.buffer.read()
old=p.read_bytes()
if hashlib.sha256(old).hexdigest()!=expected:
    raise SystemExit('Configuration changed')
if json.loads(old).get('dry_run') is not True or json.loads(data).get('dry_run') is not True:
    raise SystemExit('Dry-run required')
fd,tmp=tempfile.mkstemp(prefix='.quant-config-',dir=p.parent)
try:
    with os.fdopen(fd,'wb') as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.chmod(tmp,p.stat().st_mode & 0o777)
    if p.read_bytes()!=old:
        raise SystemExit('Configuration changed')
    os.replace(tmp,p)
    d=os.open(p.parent,os.O_RDONLY|os.O_DIRECTORY)
    try: os.fsync(d)
    finally: os.close(d)
finally:
    if os.path.exists(tmp): os.unlink(tmp)
"""

def request(route, token, method="GET"):
    req = urllib.request.Request(API+route, method=method,
        headers={"Authorization": token, "Accept": "application/json"},
        data=b"" if method=="POST" else None)
    with urllib.request.urlopen(req, timeout=10) as response:
        return json.load(response)

def login():
    username = input("Freqtrade username: ")
    password = getpass.getpass("Freqtrade password: ")
    basic = base64.b64encode((username+":"+password).encode()).decode()
    token = request("token/login", "Basic "+basic, "POST")["access_token"]
    return "Bearer "+token

def active():
    return docker("exec", ENGINE, "cat", "/freqtrade/user_data/config.json")

def replace(expected, data):
    subprocess.run(["docker","exec","-i",ENGINE,"python","-c",REPLACE,expected],
                   input=data, check=True, timeout=30)
    if active()!=data:
        raise RuntimeError("Read-back mismatch; inspect before restart")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["apply","rollback"])
    parser.add_argument("--stage", required=True, type=Path)
    args = parser.parse_args()
    root = args.stage.resolve()
    target = root/"candidate"
    base = (root/"config.base.json").read_bytes()
    candidate = (target/"config.candidate.json").read_bytes()
    manifest = json.loads((target/"manifest.json").read_text())
    reports = sorted(target.glob("validation-*/evidence.json"))
    passed = [json.loads(p.read_text()) for p in reports]
    passed = [e for e in passed if e.get("status")=="passed" and e.get("candidate_sha256")==digest(candidate)]
    if not passed:
        raise RuntimeError("No matching validation")
    evidence = passed[-1]
    check_candidate(base,candidate,manifest,evidence)
    if base==candidate:
        raise RuntimeError("No change")
    token = login()
    if input("Type CONFIRMER to "+args.action+" a stopped DRY-RUN configuration: ")!="CONFIRMER":
        raise RuntimeError("Confirmation required")
    with maintenance_gate(GATE):
        require_stopped(request,token)
        image = docker("inspect",ENGINE,"--format","{{.Image}}").decode().strip()
        if image != evidence.get("image"):
            raise RuntimeError("Engine image differs from validation")
        before, after = (base,candidate) if args.action=="apply" else (candidate,base)
        if active()!=before:
            raise RuntimeError("Active configuration differs from expected version")
        # Save a durable local journal before writing anything.
        journal = root/("transaction-"+args.action+".json")
        if journal.exists():
            raise RuntimeError("Transaction journal exists; inspect it first")
        record = {"action":args.action,"status":"pending","before_sha256":digest(before),"after_sha256":digest(after)}
        atomic_write(journal,json.dumps(record,indent=2).encode())
        require_stopped(request,token)
        replace(digest(before),after)
        record["status"]="file_applied_engine_not_reloaded"
        atomic_write(journal,json.dumps(record,indent=2).encode())
        print(json.dumps(record,indent=2))
        print("Engine remains stopped. No reload or start issued.")

if __name__=="__main__":
    os.umask(0o077)
    main()
