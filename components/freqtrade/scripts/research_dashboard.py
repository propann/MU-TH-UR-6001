"""Loopback-only local research dashboard. No job execution or trading routes."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sqlite3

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

class Handler(BaseHTTPRequestHandler):
    def send(self, body, content_type, status=200):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get("Host") not in {"localhost:8787", "127.0.0.1:8787"}:
            return self.send(b"Forbidden", "text/plain", 403)
        if self.path == "/":
            return self.send(PAGE.read_bytes(), "text/html; charset=utf-8")
        try:
            if self.path == "/api/inventory":
                data = lab.inventory()
            elif self.path == "/api/experiments":
                data = experiments()
            elif self.path == "/api/strategies":
                data = [{"name": name, "sha256": lab.common.sha256(lab.ROOT / "strategies" / (name + ".py"))}
                        for name in sorted(lab.STRATEGIES)]
            else:
                return self.send(b"Not found", "text/plain", 404)
            return self.send(json.dumps(data, allow_nan=False).encode(), "application/json")
        except Exception:
            return self.send(b'{"error":"Research data unavailable"}', "application/json", 503)

if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
