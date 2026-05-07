import http.server
import json
import os
import threading
import time
from urllib.parse import urlparse, parse_qs

PORT = 5000
BASE = os.path.dirname(os.path.abspath(__file__))

VALID_SCENARIOS = {'dcns', 'vrgame', 'microservices'}

def run_scan():
    os.system(f'cd {BASE} && sudo python3 network_scanner.py')

class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        parsed  = urlparse(self.path)
        path    = parsed.path
        params  = parse_qs(parsed.query)

        allowed = ('/', '/api/network-status', '/api/simulation-results')
        if path not in allowed:
            self.send_response(404)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(json.dumps({"error": "not found"}).encode())
            return

        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()

        # /api/simulation-results?scenario=<id>  →  results_<id>.json
        # /api/simulation-results (no param)      →  results.json
        if path == '/api/simulation-results':
            scenario = params.get('scenario', [None])[0]
            if scenario in VALID_SCENARIOS:
                fname = f"{BASE}/results_{scenario}.json"
            else:
                fname = f"{BASE}/results.json"
        else:
            fname = f"{BASE}/results.json"

        try:
            with open(fname) as f:
                self.wfile.write(f.read().encode())
        except FileNotFoundError:
            self.wfile.write(json.dumps({"error": f"file not found: {fname}"}).encode())
        except Exception as e:
            self.wfile.write(json.dumps({"error": str(e)}).encode())

    def do_POST(self):
        print("Starting live network scan...")
        threading.Thread(target=run_scan).start()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(json.dumps({"status": "scanning"}).encode())

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def log_message(self, format, *args):
        pass

# Auto scan on startup
print("🔍 Running initial network scan...")
threading.Thread(target=run_scan).start()

print(f"✅ Server running at http://localhost:{PORT}")
http.server.HTTPServer(("", PORT), Handler).serve_forever()
