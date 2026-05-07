import http.server
import json
import os
import threading
import time

PORT = 5000
BASE = os.path.dirname(os.path.abspath(__file__))

def run_scan():
    os.system(f'cd {BASE} && sudo python3 network_scanner.py')

class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        try:
            with open(f"{BASE}/results.json") as f:
                self.wfile.write(f.read().encode())
        except:
            self.wfile.write(json.dumps({}).encode())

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
