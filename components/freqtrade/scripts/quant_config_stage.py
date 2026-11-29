"""Stage an Obsidian draft against the running engine without modifying it."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

from quant_config import prepare, fingerprint
from quant_config_validate import IMAGE

ENGINE = "quantapex-freqtrade-core"
SCRIPTS = Path(__file__).resolve().parent

def docker(*args):
    return subprocess.check_output(["docker", *args], timeout=30)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--draft", required=True, type=Path)
    parser.add_argument("--root", type=Path, default=Path.home()/"quant-backups"/"config-studio")
    args = parser.parse_args()
    draft = json.loads(args.draft.read_text())
    image = docker("inspect", ENGINE, "--format", "{{.Image}}").decode().strip()
    if not IMAGE.fullmatch(image):
        raise ValueError("Invalid engine image")
    base = docker("exec", ENGINE, "cat", "/freqtrade/user_data/config.json")
    config = json.loads(base)
    candidate = prepare(config, draft, [draft["strategy"]])
    args.root.mkdir(parents=True, mode=0o700, exist_ok=True)
    root = Path(tempfile.mkdtemp(prefix="stage-", dir=args.root))
    print("Private stage:", root, flush=True)
    (root/"config.base.json").write_bytes(base)
    (root/"draft.json").write_text(json.dumps(draft, indent=2))
    strategies = root/"strategies"
    strategies.mkdir(mode=0o700)
    docker("cp", ENGINE+":/freqtrade/user_data/strategies/.", str(strategies))
    target = root/"candidate"
    target.mkdir(mode=0o700)
    data = (json.dumps(candidate, indent=2, allow_nan=False)+"\n").encode()
    (target/"config.candidate.json").write_bytes(data)
    (target/"manifest.json").write_text(json.dumps({
        "base_sha256": fingerprint(base),
        "candidate_sha256": fingerprint(data),
        "status": "prepared_not_engine_validated"
    }, indent=2))
    subprocess.run([sys.executable, str(SCRIPTS/"quant_config_validate.py"),
                    "--candidate", str(target), "--strategies", str(strategies),
                    "--image", image], check=True, timeout=220)
    if docker("exec", ENGINE, "cat", "/freqtrade/user_data/config.json") != base:
        raise RuntimeError("Active configuration changed during staging")
    if docker("inspect", ENGINE, "--format", "{{.Image}}").decode().strip() != image:
        raise RuntimeError("Engine image changed during staging")
    print("STAGE VALIDATED - no active configuration modified")
    print("Candidate:", target)

if __name__ == "__main__":
    os.umask(0o077)
    main()
