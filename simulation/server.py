import http.server
import json
import os
import sys
import threading
import time
from urllib.parse import urlparse, parse_qs

PORT = 5000
BASE = os.path.dirname(os.path.abspath(__file__))

# Import scan() directly — server runs with sudo, so nmap gets root privileges
# without needing a separate subprocess escalation.
sys.path.insert(0, BASE)
from network_scanner import scan as run_network_scan

VALID_SCENARIOS = {'dcns', 'vrgame', 'microservices', 'healthcare'}

def run_scan():
    os.system(f'cd {BASE} && sudo python3 network_scanner.py')

class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        parsed = urlparse(self.path)
        path   = parsed.path
        params = parse_qs(parsed.query)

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

        if path == '/api/network-status':
            # Live WiFi scan data — written exclusively by network_scanner.py
            fname = f"{BASE}/network_status.json"

        elif path == '/api/simulation-results':
            # iFogSim results — written exclusively by parse.py
            scenario = params.get('scenario', [None])[0]
            if scenario in VALID_SCENARIOS:
                fname = f"{BASE}/results_{scenario}.json"
            else:
                fname = f"{BASE}/results.json"

        else:
            # Root '/' — simulation metrics for Live Monitor KPI cards
            fname = f"{BASE}/results.json"

        try:
            with open(fname) as f:
                self.wfile.write(f.read().encode())
        except FileNotFoundError:
            self.wfile.write(json.dumps({"error": f"file not found: {fname}"}).encode())
        except Exception as e:
            self.wfile.write(json.dumps({"error": str(e)}).encode())

    def do_POST(self):
        parsed = urlparse(self.path)
        path   = parsed.path

        if path == '/api/rescan':
            # Call scan() directly in this process — inherits the server's sudo
            # privileges so nmap can perform ARP/ICMP discovery without a separate
            # subprocess escalation.
            print("🔄 Rescan requested via /api/rescan — running scan directly ...")
            data = run_network_scan()  # blocks (~40 s) then writes network_status.json
            device_count = len(data.get("devices", [])) if data else 0

            print(f"✅ Rescan complete — {device_count} device(s) found")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(json.dumps({"status": "complete", "devices": device_count}).encode())
        else:
            self.send_response(404)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(json.dumps({"error": "not found"}).encode())

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def log_message(self, format, *args):
        pass

import psutil

def update_bandwidth():
    while True:
        try:
            net1 = psutil.net_io_counters()
            time.sleep(3)
            net2 = psutil.net_io_counters()
            sent = round((net2.bytes_sent - net1.bytes_sent) / 1024 / 3, 2)
            recv = round((net2.bytes_recv - net1.bytes_recv) / 1024 / 3, 2)
            fname = f"{BASE}/network_status.json"
            if os.path.exists(fname):
                with open(fname) as f:
                    data = json.load(f)
                data["bandwidth"] = {"sent_kbps": sent, "recv_kbps": recv}
                data["network_usage"] = sent + recv
                with open(fname, "w") as f:
                    json.dump(data, f, indent=2)
        except Exception as e:
            time.sleep(3)

threading.Thread(target=update_bandwidth, daemon=True).start()

# Auto scan on startup — writes to network_status.json
print("🔍 Running initial network scan...")
threading.Thread(target=run_scan).start()

print(f"✅ Server running at http://localhost:{PORT}")
http.server.HTTPServer(("", PORT), Handler).serve_forever()
