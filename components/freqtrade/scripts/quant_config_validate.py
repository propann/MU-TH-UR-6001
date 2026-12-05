"""Validate a prepared candidate using the pinned local engine image.

No trading command, no production volume, no runtime credentials.
A successful discovery report is not a live-trading qualification.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
from datetime import datetime, timezone

ERROR = re.compile(r"\bCRITICAL\b| - ERROR - ")
IMAGE = re.compile(r"sha256:[0-9a-f]{64}")

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def assess(text, strategy):
    if ERROR.search(text):
        raise ValueError("Erreur Freqtrade dans le rapport")
    rows = []
    for line in text.splitlines():
        fields = [x.strip() for x in line.strip().strip("│").split("│")]
        if len(fields) >= 3 and fields[0] == strategy:
            rows.append(fields[2])
    if rows != ["OK"]:
        raise ValueError("Strategie absente, ambigue ou non valide")
    return True

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--candidate", required=True, type=Path)
    p.add_argument("--strategies", required=True, type=Path)
    p.add_argument("--image", required=True)
    a = p.parse_args()
    if not IMAGE.fullmatch(a.image):
        raise ValueError("Image locale immuable requise")
    root = a.candidate.resolve()
    strategies = a.strategies.resolve()
    if not strategies.is_dir():
        raise ValueError("Repertoire strategies absent")
    config = root / "config.candidate.json"
    manifest = json.loads((root / "manifest.json").read_text())
    sha = digest(config)
    if sha != manifest["candidate_sha256"]:
        raise ValueError("Empreinte candidat modifiee")
    c = json.loads(config.read_text())
    if c.get("dry_run") is not True or c.get("add_config_files"):
        raise ValueError("Configuration non autorisee")
    strategy = c["strategy"]
    report = Path(tempfile.mkdtemp(prefix="validation-", dir=root))
    report.chmod(0o700)
    # Copy only whitelisted non-secret values into the sandbox config.
    # Preserve the remaining schema but remove known credential fields.
    exchange = c.get("exchange", {})
    for key in ("key", "secret", "password", "uid", "private_key", "walletAddress", "wallet_address"):
        exchange.pop(key, None)
    # Freqtrade 2026.7 requires these fields even when Telegram is disabled.
    c["telegram"] = {"enabled": False, "token": "validation-only", "chat_id": "0"}
    c["api_server"] = {"enabled": False, "listen_ip_address": "127.0.0.1",
                       "listen_port": 8080, "username": "validation",
                       "password": "validation-only",
                       "jwt_secret_key": "isolated-validation-not-for-production-2026"}
    c.pop("db_url", None)
    c.pop("strategy_path", None)
    c.pop("user_data_dir", None)
    # The source candidate is never rewritten. The derivative is private.
    sandbox = report / "sandbox.json"
    sandbox.write_text(json.dumps(c, allow_nan=False))
    sandbox.chmod(0o600)
    command = ["docker", "run", "--rm", "--network", "none", "--cap-drop", "ALL",
               "--security-opt", "no-new-privileges:true", "--cpus", "2",
               "--memory", "2g", "--pids-limit", "128",
               "--user", f"{os.getuid()}:{os.getgid()}",
               "--tmpfs", "/tmp:rw,mode=1777",
               "--tmpfs", f"/freqtrade/user_data:rw,uid={os.getuid()},gid={os.getgid()},mode=0700",
               "-e", "NUMEXPR_MAX_THREADS=2", "-e", "OMP_NUM_THREADS=2",
               "--mount", f"type=bind,source={sandbox},target=/candidate.json,readonly",
               "--mount", f"type=bind,source={strategies},target=/validation/strategies,readonly",
               "--entrypoint", "freqtrade", a.image, "list-strategies",
               "--config", "/candidate.json", "--strategy-path", "/validation/strategies", "--no-color"]
    log = report / "strategies.log"
    evidence = {"status": "failed", "candidate_sha256": sha,
                "image": a.image, "strategy": strategy,
                "checked_at": datetime.now(timezone.utc).isoformat(),
                "scope": "schema_and_strategy_discovery_only"}
    try:
        # Never pass the active engine environment into the container.
        with log.open("w") as stream:
            log.chmod(0o600)
            result = subprocess.run(command, stdout=stream, stderr=subprocess.STDOUT, timeout=180, check=False)
        if result.returncode:
            raise ValueError("Code retour Freqtrade non nul")
        assess(log.read_text(errors="replace"), strategy)
        if digest(config) != sha:
            raise ValueError("Candidat modifie pendant la validation")
        evidence["status"] = "passed"
    finally:
        evidence_file = report / "evidence.json"
        evidence_file.write_text(json.dumps(evidence, indent=2) + "\n")
        evidence_file.chmod(0o600)
        print(report)
    print("VALIDATION SCHEMA + DECOUVERTE OK")

if __name__ == "__main__":
    os.umask(0o077)
    main()
