"""Public Hyperliquid market context, no account access or trading actions."""
from __future__ import annotations

import json
import math
import statistics
import threading
import time
import urllib.request
from datetime import datetime, timezone

URL = "https://api.hyperliquid.xyz/info"
COINS = ("BTC", "ETH", "SOL", "LINK", "AVAX")
MAX_BYTES = 2 * 1024 * 1024
CACHE_SECONDS = 60
_lock = threading.Lock()
_cache = None
_cached_at = 0.0
_attempted_at = -1000.0

class MarketError(RuntimeError):
    pass

def finite(value):
    try:
        n = float(value)
        return n if math.isfinite(n) else None
    except (ValueError, TypeError, OverflowError):
        return None

def public_info(payload):
    request = urllib.request.Request(URL, data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "Accept": "application/json"}, method="POST")
    with urllib.request.urlopen(request, timeout=2.5) as response:
        raw = response.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise MarketError("Oversized public response")
    return json.loads(raw)

def ratio_pct(a, b):
    if a is None or b is None or b <= 0 or a <= 0:
        return None
    result = (a / b - 1) * 100
    return round(result, 6) if math.isfinite(result) else None

def analyze(payload, now):
    if not isinstance(payload, list) or len(payload) != 2 or not isinstance(payload[0], dict) or not isinstance(payload[1], list):
        raise MarketError("Invalid metadata response")
    universe = payload[0].get("universe")
    contexts = payload[1]
    if not isinstance(universe, list) or len(universe) != len(contexts):
        raise MarketError("Mismatched market metadata")
    markets = []
    for asset, ctx in zip(universe, contexts):
        if not isinstance(asset, dict) or not isinstance(ctx, dict):
            continue
        coin = asset.get("name")
        if coin not in COINS or asset.get("isDelisted"):
            continue
        mark = finite(ctx.get("markPx"))
        if mark is None or mark <= 0:
            continue
        change = ratio_pct(mark, finite(ctx.get("prevDayPx")))
        funding = finite(ctx.get("funding"))
        funding_pct = funding * 100 if funding is not None else None
        if funding_pct is not None and not math.isfinite(funding_pct):
            funding_pct = None
        volume = finite(ctx.get("dayNtlVlm"))
        oi = finite(ctx.get("openInterest"))
        markets.append({"coin": coin, "mark_price": mark, "change_24h_pct": change,
            "funding_hourly_pct": funding_pct,
            "volume_24h_usdc": volume if volume is not None and volume >= 0 else None,
            "open_interest_base": oi if oi is not None and oi >= 0 else None,
            "mark_oracle_basis_pct": ratio_pct(mark, finite(ctx.get("oraclePx")))})
    if not markets or len({m["coin"] for m in markets}) != len(markets):
        raise MarketError("Missing or duplicate market context")
    changes = [m["change_24h_pct"] for m in markets if m["change_24h_pct"] is not None]
    breadth = sum(x > 0 for x in changes) / len(changes) if changes else None
    median = statistics.median(changes) if changes else None
    # Descriptive heuristic, not a forecast or entry signal.
    regime = "insufficient_data"
    if len(changes) == len(COINS):
        regime = "broad_rise" if breadth >= .8 and median > 1 else "broad_decline" if breadth <= .2 and median < -1 else "mixed"
    return {"schema_version": 1, "source": "Hyperliquid public metaAndAssetCtxs",
        "observed_at": datetime.fromtimestamp(now, timezone.utc).isoformat(),
        "status": "fresh", "markets": sorted(markets, key=lambda m: COINS.index(m["coin"])),
        "coverage": {"expected": len(COINS), "observed": len(markets), "with_24h_change": len(changes)},
        "diagnostic": {"regime_24h": regime, "positive_breadth": breadth, "median_change_24h_pct": median,
            "limitations": ["Five-asset snapshot; no historical volatility or order-book analysis.",
                "Descriptive thresholds only; no prediction or trade instruction.",
                "Funding is the current hourly rate, not realized funding."]}}

def snapshot():
    global _cache, _cached_at, _attempted_at
    if not _lock.acquire(blocking=False):
        raise MarketError("Market refresh in progress")
    try:
        now = time.monotonic()
        if _cache is not None and now - _cached_at < CACHE_SECONDS:
            return _cache
        if now - _attempted_at < 15:
            raise MarketError("Market refresh temporarily unavailable")
        _attempted_at = now
        try:
            result = analyze(public_info({"type": "metaAndAssetCtxs"}), time.time())
        except (OSError, ValueError, MarketError):
            raise MarketError("Public market data unavailable") from None
        _cache, _cached_at = result, time.monotonic()
        return result
    finally:
        _lock.release()

if __name__ == "__main__":
    try:
        print(json.dumps(snapshot(), ensure_ascii=False, allow_nan=False, indent=2))
    except MarketError as exc:
        raise SystemExit(str(exc))
