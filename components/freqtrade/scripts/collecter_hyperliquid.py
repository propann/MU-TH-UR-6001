#!/usr/bin/env python3
"""Photographie publique Hyperliquid et bougies récentes, sans portefeuille."""
import argparse
import hashlib
import json
import re
import time
import urllib.request
from pathlib import Path

if __package__:
    from .collecter_backtests import INTERVALS, validate
else:
    from collecter_backtests import INTERVALS, validate


def info(payload):
    request = urllib.request.Request("https://api.hyperliquid.xyz/info", data=json.dumps(payload).encode(),
                                     headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--coins", nargs="+", default=["BTC", "ETH", "SOL"])
    parser.add_argument("--interval", choices=INTERVALS, default="15m")
    parser.add_argument("--output", type=Path, default=Path.home() / "serveur-local/donnees/backtests/hyperliquid/recent")
    args = parser.parse_args()
    if not all(re.fullmatch("[A-Z0-9]{1,20}", coin) for coin in args.coins):
        parser.error("Symboles perpétuels simples attendus")
    directory = args.output.expanduser().resolve()
    if any((parent / ".git").is_file() or (parent / ".git/HEAD").is_file() for parent in (directory, *directory.parents)):
        parser.error("Les données doivent rester hors Git")
    directory.mkdir(parents=True, exist_ok=True)
    snapshot = info({"type": "metaAndAssetCtxs"})
    names = {entry["name"] for entry in snapshot[0]["universe"]}
    if not set(args.coins) <= names:
        parser.error("Une des paires n'est pas présente dans les métadonnées actuelles")
    now = int(time.time() * 1000)
    step = INTERVALS[args.interval]
    end = now // step * step
    (directory / f"market-context-{now}.json").write_text(json.dumps({"collected_at_ms": now, "response": snapshot}) + "\n")
    for coin in args.coins:
        # 4 999 périodes fermées : l'API conserve au plus 5 000 bougies.
        payload = {"type": "candleSnapshot", "req": {"coin": coin, "interval": args.interval, "startTime": end - 4999 * step, "endTime": end - 1}}
        candles = info(payload)
        rows = sorted([[int(c["t"]), *[float(c[k]) for k in ("o", "h", "l", "c", "v")]] for c in candles if int(c["t"]) < end], key=lambda row: row[0])
        validate(rows, step)
        target = directory / f"{coin}_USDC_USDC-{args.interval}-futures.json"
        data = json.dumps(rows, separators=(",", ":")).encode()
        temporary = target.with_suffix(".json.part")
        temporary.write_bytes(data)
        temporary.replace(target)
        manifest = {"provider": "hyperliquid", "market": "perpetual", "coin": coin, "interval": args.interval,
                    "rows": len(rows), "collected_at_ms": now, "sha256": hashlib.sha256(data).hexdigest(),
                    "source": "https://api.hyperliquid.xyz/info", "request": payload, "first_open_ms": rows[0][0], "last_open_ms": rows[-1][0]}
        target.with_suffix(".manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
        print(f"OK {coin} : {len(rows)} bougies natives récentes. Aucun historique ancien reconstitué.", flush=True)
        time.sleep(.5)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
