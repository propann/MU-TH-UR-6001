"""Offline candidate preparation. Never writes the active engine configuration."""
import argparse
import copy
import hashlib
import json
import math
import os
import pathlib
import re
import tempfile

FIELDS = {"strategy", "timeframe", "stake_amount", "max_open_trades", "pairs"}

def prepare(config, draft, strategies):
    if not isinstance(config, dict) or config.get("dry_run") is not True:
        raise ValueError("Dry-run obligatoire")
    if not isinstance(draft, dict) or set(draft) != FIELDS:
        raise ValueError("Champs du brouillon invalides")
    exchange = config.get("exchange", {})
    if exchange.get("name") != "hyperliquid" or config.get("stake_currency") != "USDC":
        raise ValueError("Profil Hyperliquid USDC requis")
    if config.get("add_config_files"):
        raise ValueError("Configuration supplementaire non qualifiee")
    strategy = draft["strategy"]
    if not isinstance(strategy, str) or not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]{0,127}", strategy) or strategy not in strategies:
        raise ValueError("Strategie indisponible")
    tf = draft["timeframe"]
    if tf not in ("1m", "5m", "15m", "30m", "1h", "4h"):
        raise ValueError("Timeframe non autorise")
    stake, count = draft["stake_amount"], draft["max_open_trades"]
    if type(stake) not in (int, float) or not 0 < stake <= 1000000 or not math.isfinite(stake):
        raise ValueError("Capital invalide")
    if type(count) is not int or not 1 <= count <= 20:
        raise ValueError("Nombre de positions invalide")
    pairs = draft["pairs"]
    if not isinstance(pairs, list) or not 1 <= len(pairs) <= 30 or any(not isinstance(p, str) for p in pairs):
        raise ValueError("Paires invalides")
    if len(set(pairs)) != len(pairs) or any(p not in exchange.get("pair_whitelist", []) for p in pairs):
        raise ValueError("Paires hors whitelist ou dupliquees")
    candidate = copy.deepcopy(config)
    for k in FIELDS - {"pairs"}:
        candidate[k] = draft[k]
    candidate["exchange"]["pair_whitelist"] = pairs[:]
    return candidate

def fingerprint(data):
    return hashlib.sha256(data).hexdigest()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", required=True, type=pathlib.Path)
    parser.add_argument("--draft", required=True, type=pathlib.Path)
    parser.add_argument("--output-dir", required=True, type=pathlib.Path)
    parser.add_argument("--strategy", required=True, action="append")
    args = parser.parse_args()
    base = args.base.read_bytes()
    candidate = prepare(json.loads(base), json.loads(args.draft.read_bytes()), args.strategy)
    payload = (json.dumps(candidate, indent=2, allow_nan=False) + "\n").encode()
    # Unique directory, private permissions; no overwrite of existing files.
    args.output_dir.mkdir(mode=0o700, parents=True, exist_ok=True)
    root = pathlib.Path(tempfile.mkdtemp(prefix="candidate-", dir=args.output_dir))
    os.chmod(root, 0o700)
    for name, data in (
        ("config.candidate.json", payload),
        ("manifest.json", (json.dumps({"base_sha256": fingerprint(base), "candidate_sha256": fingerprint(payload), "status": "prepared_not_engine_validated"}, indent=2) + "\n").encode()),
    ):
        fd = os.open(root / name, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "wb") as stream:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
    print(root)

if __name__ == "__main__":
    main()
