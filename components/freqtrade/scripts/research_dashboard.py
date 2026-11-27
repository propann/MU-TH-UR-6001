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
import research_jobs as jobs
import research_compare
import research_indicator_catalog as indicators
import research_indicator_composer as composer
import research_hyperopt as hyperopt
import strategy_studio
import secrets
import os

import hyperliquid_research as lab

PAGE = Path(__file__).with_name("research_dashboard.html")
PORT = 8787

def lan_key():
    value = os.environ.get('QUANT_LAN_RESEARCH_KEY', '')
    return value if len(value) >= 32 and value.isascii() else ''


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

    def json_response(self, value, status=200):
        return self.send(json.dumps(value, allow_nan=False).encode(), "application/json", status)

    def do_POST(self):
        if self.path not in {"/api/backtest", "/api/hyperopt"} or not jobs.enabled():
            return self.json_response({"error":"Studio disabled or unknown route"}, 403)
        host = self.headers.get("Host")
        if host not in {"localhost:8787", "127.0.0.1:8787"}:
            return self.json_response({"error":"Forbidden host"}, 403)
        origin = self.headers.get("Origin")
        local = origin == "http://" + host and secrets.compare_digest(self.headers.get("X-Quant-Token", ""), jobs.TOKEN)
        key = lan_key()
        remote = bool(key) and self.headers.get("X-Quant-LAN") == "1" and secrets.compare_digest(self.headers.get("X-Quant-Key", "").encode(), key.encode())
        if not (local or remote):
            return self.json_response({"error":"Unauthorized research submission"}, 403)
        if self.headers.get("Content-Type") != "application/json":
            return self.json_response({"error":"JSON required"}, 415)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 4096:
                return self.json_response({"error":"Invalid body size"}, 400)
            self.connection.settimeout(10)
            body = json.loads(self.rfile.read(length))
            result = jobs.launch(body) if self.path == "/api/backtest" else jobs.submit(hyperopt.validate(body), hyperopt.run, "hyperopt")
            return self.json_response(result, 202)
        except BlockingIOError:
            return self.json_response({"error":"Un calcul est déjà actif"}, 409)
        except (ValueError, TypeError, lab.common.ResearchError):
            return self.json_response({"error":"Paramètres invalides"}, 400)
        except Exception:
            return self.json_response({"error":"Lancement indisponible"}, 503)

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
            if route.path == "/api/composer/catalog":
                data = {"functions": sorted(composer.FUNCTIONS), "transforms": sorted(composer.TRANSFORMS), "max_nodes": composer.MAX_NODES}
            elif route.path == "/api/composer/series":
                raw = q.get("nodes", [])
                if len(raw) != 1 or len(raw[0]) > 4096:
                    raise ValueError("Invalid graph")
                data = composer.evaluate(pair, json.loads(raw[0]))
            elif self.path == "/api/indicators":
                data = indicators.catalogue()
            elif route.path == "/api/indicator-series":
                raw = q.get("parameters", ["{}"])
                if len(raw) != 1 or len(raw[0]) > 2048:
                    raise ValueError("Invalid parameters")
                params = json.loads(raw[0])
                if not isinstance(params, dict):
                    raise ValueError("Invalid parameters")
                data = indicators.evaluate(pair, q.get("name", ["RSI"])[0], params)
            elif route.path == "/api/hyperopt/result":
                ids = q.get("id", [])
                if len(ids) != 1:
                    raise ValueError("Select exactly one Hyperopt result")
                data = hyperopt.result_summary(ids[0])
            elif self.path == "/api/hyperopt/history":
                data = hyperopt.history()
            elif route.path == "/api/compare":
                data = research_compare.compare(q.get("id", []))
            elif self.path == "/api/backtest/status":
                data = {"enabled": jobs.enabled(), "lan_submit": bool(lan_key()) and jobs.enabled(), **jobs.status()}
            elif self.path == "/api/backtest/session":
                data = {"enabled": jobs.enabled(), "token": jobs.TOKEN if jobs.enabled() else None}
            elif route.path == "/api/series":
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
            elif route.path == "/api/strategy/detail":
                names = q.get("name", [])
                if len(names) != 1:
                    raise ValueError("Select exactly one strategy")
                data = strategy_studio.research_detail(lab.ROOT / "strategies", names[0], lab.STRATEGIES)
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
