import http.server
import json
import os
import threading

PORT = 5000
BASE = os.path.dirname(os.path.abspath(__file__))
IFOGSIM = os.path.expanduser("~/iFogSim")

def run_simulation(num_fog_nodes=3, num_devices=9):
    cmd = f'cd {IFOGSIM} && java -cp "out/production/iFogSim2:jars/*:jars/commons-math3-3.5/*" org.fog.test.perfeval.MicroservicesAppSample1 {num_fog_nodes} {num_devices} > {BASE}/output.txt 2>&1'
    os.system(cmd)
    os.system(f'cd {BASE} && python3 parse.py {num_fog_nodes} {num_devices}')

class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        with open(f"{BASE}/results.json") as f:
            self.wfile.write(f.read().encode())

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        body = json.loads(self.rfile.read(length))
        num_fog_nodes = body.get("num_fog_nodes", 3)
        num_devices = body.get("num_devices", 9)
        print(f"Running simulation: {num_fog_nodes} fog nodes, {num_devices} devices")
        threading.Thread(target=run_simulation, args=(num_fog_nodes, num_devices)).start()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(json.dumps({"status": "started"}).encode())

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def log_message(self, format, *args):
        pass

print(f"✅ Server running at http://localhost:{PORT}")
http.server.HTTPServer(("", PORT), Handler).serve_forever()
