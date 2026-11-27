"""Loopback-only local research dashboard. No job execution or trading routes."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sqlite3
import math
from urllib.parse import urlsplit, parse_qs
import pandas as pd
import research_indicator_audit as inspector
import mother_quant

import hyperliquid_research as lab

PAGE = Path(__file__).with_name("research_dashboard.html")
PORT = 8787

def experiments():
    path = lab.DATA / "experiments.sqlite3"
    if not path.exists():
        return []
    with sqlite3.connect(path.as_uri() + "?mode=ro", uri=True, timeout=2) as db:
        return [json.loads(row[0]) for row in db.execute(
            "SELECT payload FROM experiments ORDER BY created_at DESC LIMIT 100")]

def market_series(pair, strategy):
    if pair not in lab.PAIRS or strategy not in lab.STRATEGIES:
        raise ValueError("Invalid selection")
    import importlib
    import sys
    sys.path.insert(0, str(lab.ROOT / "strategies")) if str(lab.ROOT / "strategies") not in sys.path else None
    instance = getattr(importlib.import_module(strategy), strategy)({})
    stem = pair.replace("/", "_").replace(":", "_")
    path = lab.DATA / "data" / "hyperliquid" / "futures" / f"{stem}-15m-futures.feather"
    source = pd.read_feather(path).sort_values("date").reset_index(drop=True)
    frame = instance.populate_indicators(source.copy(deep=True), {"pair":pair})
    columns = [c for c in frame.columns if c != "date" and pd.api.types.is_numeric_dtype(frame[c])]
    frame = frame.tail(400)
    def clean(x):
        return float(x) if pd.notna(x) and math.isfinite(float(x)) else None
    return {"pair":pair,"strategy":strategy,"columns":columns,
            "rows":[{"date":pd.Timestamp(row.date).isoformat(), **{c:clean(row[c]) for c in columns}}
                    for _,row in frame.iterrows()]}

class Handler(BaseHTTPRequestHandler):
    def send(self, body, content_type, status=200, embedded_page=False):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        # Only the read-only HTML page may be embedded by Obsidian. JSON and errors remain unframeable.
        ancestors = "app://obsidian.md" if embedded_page else "'none'"
        if not embedded_page:
            self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Security-Policy", f"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors {ancestors}; base-uri 'none'")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get("Host") not in {"localhost:8787", "127.0.0.1:8787"}:
            return self.send(b"Forbidden", "text/plain", 403)
        if self.path == "/":
            return self.send(PAGE.read_bytes(), "text/html; charset=utf-8", embedded_page=True)
        route = urlsplit(self.path)
        q = parse_qs(route.query)
        pair = q.get("pair", [lab.PAIRS[0]])[0]
        strategy = q.get("strategy", ["IchiV1Research"])[0]
        try:
            if route.path == "/api/series":
                data = market_series(pair, strategy)
            elif route.path == "/api/indicator-audit":
                if pair not in lab.PAIRS or strategy not in lab.STRATEGIES:
                    raise ValueError("Invalid selection")
                data = inspector.audit(strategy, pair)
            elif route.path == "/api/market":
                data = mother_quant.snapshot()
            elif self.path == "/api/inventory":
                data = lab.inventory()
            elif self.path == "/api/experiments":
                data = experiments()
            elif self.path == "/api/strategies":
                data = [{"name": name, "sha256": lab.common.sha256(lab.ROOT / "strategies" / (name + ".py"))}
                        for name in sorted(lab.STRATEGIES)]
            else:
                return self.send(b"Not found", "text/plain", 404)
            return self.send(json.dumps(data, allow_nan=False).encode(), "application/json")
        except ValueError:
            return self.send(b'{"error":"Invalid selection or data"}', "application/json", 400)
        except Exception:
            return self.send(b'{"error":"Research data unavailable"}', "application/json", 503)

if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
