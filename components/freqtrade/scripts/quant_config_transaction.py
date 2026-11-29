"""File transaction rehearsal only. No Docker or engine access."""
import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import tempfile

from quant_config import prepare

def digest(data):
    return hashlib.sha256(data).hexdigest()

def atomic_write(path, data):
    fd, name = tempfile.mkstemp(prefix=".quant-", dir=path.parent)
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(name, path)
        directory = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(directory)
        finally:
            os.close(directory)
    finally:
        if os.path.exists(name):
            os.unlink(name)

def check_candidate(base, candidate, manifest, evidence):
    old, new = json.loads(base), json.loads(candidate)
    if manifest.get("base_sha256") != digest(base):
        raise ValueError("Base modifiee")
    if manifest.get("candidate_sha256") != digest(candidate):
        raise ValueError("Candidat modifie")
    if (evidence.get("status") != "passed"
        or evidence.get("scope") != "schema_and_strategy_discovery_only"
        or evidence.get("candidate_sha256") != digest(candidate)
        or evidence.get("strategy") != new.get("strategy")):
        raise ValueError("Rapport incompatible")
    draft = {k: new[k] for k in ("strategy", "timeframe", "stake_amount", "max_open_trades")}
    draft["pairs"] = new["exchange"]["pair_whitelist"]
    expected = prepare(old, draft, [draft["strategy"]])
    if expected != new:
        raise ValueError("Modification hors perimetre")

def rehearse(base, candidate, manifest, evidence, output_dir):
    check_candidate(base, candidate, manifest, evidence)
    if base == candidate:
        raise ValueError("Candidat identique : preparer une variation pour tester la restauration")
    root = Path(tempfile.mkdtemp(prefix="transaction-rehearsal-", dir=output_dir))
    root.chmod(0o700)
    target = root / "config.rehearsal.json"
    backup = root / "config.before.json"
    with (root / "maintenance.lock").open("xb") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        atomic_write(target, base)
        atomic_write(backup, base)
        if digest(target.read_bytes()) != manifest["base_sha256"]:
            raise ValueError("Conflit de version")
        atomic_write(target, candidate)
        applied = digest(target.read_bytes())
        if applied != manifest["candidate_sha256"]:
            raise ValueError("Verification application echouee")
        # Never restore over a newer concurrent version.
        if digest(target.read_bytes()) != applied:
            raise ValueError("Conflit avant restauration")
        atomic_write(target, backup.read_bytes())
        restored = digest(target.read_bytes())
        if restored != manifest["base_sha256"]:
            raise ValueError("Verification restauration echouee")
        report = {"scope": "file_rehearsal_only", "status": "passed",
                  "base_sha256": digest(base), "applied_sha256": applied,
                  "restored_sha256": restored}
        atomic_write(root / "transaction.json", (json.dumps(report, indent=2)+"\n").encode())
    return root

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", required=True, type=Path)
    parser.add_argument("--candidate", required=True, type=Path)
    parser.add_argument("--evidence", required=True, type=Path)
    parser.add_argument("--output-dir", required=True, type=Path)
    args = parser.parse_args()
    root = rehearse(args.base.read_bytes(),
                    (args.candidate/"config.candidate.json").read_bytes(),
                    json.loads((args.candidate/"manifest.json").read_text()),
                    json.loads(args.evidence.read_text()), args.output_dir)
    print(root)
    print((root/"transaction.json").read_text())

if __name__ == "__main__":
    os.umask(0o077)
    main()
