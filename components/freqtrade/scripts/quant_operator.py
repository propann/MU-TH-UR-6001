"""Local dry-run operator gateway. No exchange credentials or Docker socket."""
import json
import os
from quant_maintenance import maintenance_gate, MaintenanceBusy
import urllib.request
import urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Lock

ENGINE = "http://freqtrade-engine:8080/api/v1/"
ACTIONS = {"start": "start", "pause": "stopbuy", "stop": "stop", "reload": "reload_config"}
LOCK = Lock()

def engine(route, token, method="GET"):
    req = urllib.request.Request(ENGINE + route, method=method,
        headers={"Authorization": token, "Accept": "application/json"},
        data=b"" if method == "POST" else None)
    with urllib.request.urlopen(req, timeout=8) as response:
        return json.load(response)

def execute(action, token, call=engine, gate_dir=None):
    try:
        with maintenance_gate(gate_dir or os.environ.get('QUANT_GATE_DIR', '/maintenance')):
            return execute_locked(action, token, call)
    except MaintenanceBusy:
        return 409, {'error': 'Maintenance en cours'}


def execute_locked(action, token, call=engine):
    if not isinstance(action, str) or action not in ACTIONS:
        return 400, {"error": "Action interdite"}
    with LOCK:
        config = call("show_config", token)
        if not isinstance(config, dict) or config.get("dry_run") is not True:
            return 403, {"error": "Dry-run non confirmé"}
        if action in ("stop", "reload"):
            if config.get("state") not in ("stopped", "stopbuy"):
                return 409, {"error": "Suspendre les entrées avant cette commande"}
            positions = call("status", token)
            if not isinstance(positions, list) or positions:
                return 409, {"error": "Positions ouvertes ou état inconnu"}
        result = call(ACTIONS[action], token, "POST")
        if not isinstance(result, dict):
            return 502, {"error": "Réponse moteur inattendue : vérifier son état"}
        return 200, {"accepted": True, "action": action,
                     "engine_status": result.get("status")}

class Handler(BaseHTTPRequestHandler):
    timeout = 10

    def log_message(self, *args):
        pass

    def reply(self, status, value):
        body = json.dumps(value).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/healthz":
            self.reply(200, {"ok": True, "policy": "dry-run-only"})
        else:
            self.reply(404, {"error": "Route inconnue"})

    def do_POST(self):
        if self.path != "/api/operator/action":
            return self.reply(404, {"error": "Route inconnue"})
        if self.headers.get("Host") not in ("127.0.0.1:8790", "localhost:8790") or self.headers.get("Origin") or self.headers.get("Sec-Fetch-Site"):
            return self.reply(403, {"error": "Requête navigateur refusée"})
        token = self.headers.get("Authorization", "")
        if not token.startswith("Bearer ") or len(token) > 4096:
            return self.reply(401, {"error": "Session requise"})
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if not 0 < n <= 1024:
                return self.reply(400, {"error": "Corps invalide"})
            data = json.loads(self.rfile.read(n))
            if not isinstance(data, dict) or data.get("confirmation") != "CONFIRMER":
                return self.reply(400, {"error": "Confirmation requise"})
            status, result = execute(data.get("action"), token)
            self.reply(status, result)
        except urllib.error.HTTPError as exc:
            self.reply(exc.code if exc.code in (401, 403, 409) else 502,
                       {"error": "Commande refusée par le moteur"})
        except (ValueError, TypeError):
            self.reply(400, {"error": "Requête invalide"})
        except Exception:
            self.reply(502, {"error": "État incertain : vérifier le moteur avant de réessayer"})

if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8790), Handler).serve_forever()
