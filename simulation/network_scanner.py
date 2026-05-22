import subprocess
import json
import psutil
import re
import os
import time
import socket

def get_local_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.connect(("8.8.8.8", 80))
    ip = s.getsockname()[0]
    s.close()
    return ip

def get_network_range():
    ip = get_local_ip()
    parts = ip.split(".")
    return f"{parts[0]}.{parts[1]}.{parts[2]}.0/24"

def get_default_gateway():
    """Return the default gateway IP from the OS routing table."""
    # macOS: route -n get default
    try:
        result = subprocess.run(
            ["route", "-n", "get", "default"],
            capture_output=True, text=True, timeout=5
        )
        for line in result.stdout.splitlines():
            if "gateway:" in line:
                gw = line.split("gateway:")[1].strip()
                if re.match(r'\d+\.\d+\.\d+\.\d+', gw):
                    return gw
    except Exception:
        pass

    # Linux: ip route
    try:
        result = subprocess.run(
            ["ip", "route", "show", "default"],
            capture_output=True, text=True, timeout=5
        )
        m = re.search(r'default via (\d+\.\d+\.\d+\.\d+)', result.stdout)
        if m:
            return m.group(1)
    except Exception:
        pass

    # Fallback: assume first host on local subnet
    local = get_local_ip()
    parts = local.split(".")
    return f"{parts[0]}.{parts[1]}.{parts[2]}.1"

# Keywords that identify a device as a router / fog gateway
_GATEWAY_KEYWORDS = [
    "router", "gateway", "wifi router", "wi-fi router",
    "access point", "modem", "firewall", "switch",
]

def is_gateway(device, default_gw_ip):
    """
    A device acts as a fog-layer gateway if any of these is true:
      1. Its IP matches the OS default gateway.
      2. Its IP ends in .1 (standard first-host convention).
      3. Its vendor name contains a router/gateway keyword.
    """
    ip     = device.get("ip", "")
    vendor = device.get("vendor", "").lower()

    if ip == default_gw_ip:
        return True
    if ip.endswith(".1"):
        return True
    if any(kw in vendor for kw in _GATEWAY_KEYWORDS):
        return True
    return False

def get_vendor(mac):
    mac_prefix = mac[:8].lower()
    vendors = {
        "b4:86:18": "WiFi Router",
        "10:68:38": "AzureWave Device",
        "d6:4e:9b": "MacBook Pro",
        "42:77:6f": "Mobile Phone",
        "32:81:f6": "Mobile Phone",
        "82:f6:8e": "Unknown Device"
    }
    for prefix, name in vendors.items():
        if mac_prefix.startswith(prefix):
            return name
    return "Unknown Device"

def scan_devices():
    network = get_network_range()
    print(f"Scanning network: {network}")
    result = subprocess.run(
        ["nmap", "-sn", network],
        capture_output=True, text=True, timeout=300
    )
    devices = []
    current = {}
    for line in result.stdout.split("\n"):
        if "Nmap scan report" in line:
            if current:
                devices.append(current)
            ip = re.search(r'(\d+\.\d+\.\d+\.\d+)', line)
            current = {
                "ip": ip.group(1) if ip else "unknown",
                "hostname": "",
                "mac": "",
                "vendor": "Unknown Device",
                "latency": 0,
                "status": "active"
            }
            if "(" in line:
                current["hostname"] = line.split("(")[1].replace(")", "").strip()
        elif "Host is up" in line:
            lat = re.search(r'([\d.]+)s latency', line)
            if lat:
                current["latency"] = round(float(lat.group(1)) * 1000, 2)
        elif "MAC Address" in line:
            mac = re.search(r'([0-9A-Fa-f:]{17})', line)
            if mac:
                current["mac"] = mac.group(1)
                current["vendor"] = get_vendor(mac.group(1))
            vendor_match = re.search(r'\((.+)\)', line)
            if vendor_match:
                vendor = vendor_match.group(1)
                if vendor != "Unknown":
                    current["vendor"] = vendor
    # Mark local device
    local_ip = get_local_ip()
    for d in devices:
        if d["ip"] == local_ip:
            d["vendor"] = "This MacBook Pro"
            d["hostname"] = socket.gethostname()

    # Append the last device (not appended in loop)
    if current:
        if not any(d["ip"] == current.get("ip") for d in devices):
            devices.append(current)

    return devices

def get_cpu_usage():
    return psutil.cpu_percent(interval=1)

def get_bandwidth():
    net1 = psutil.net_io_counters()
    time.sleep(1)
    net2 = psutil.net_io_counters()
    sent = round((net2.bytes_sent - net1.bytes_sent) / 1024, 2)
    recv = round((net2.bytes_recv - net1.bytes_recv) / 1024, 2)
    return {"sent_kbps": sent, "recv_kbps": recv}

def scan():
    print("Starting network scan...")
    devices = scan_devices()
    cpu = get_cpu_usage()
    bandwidth = get_bandwidth()
    local_ip = get_local_ip()
    default_gw = get_default_gateway()

    # Tag each device and count real gateways
    for d in devices:
        d["is_gateway"] = is_gateway(d, default_gw)

    gateways    = [d for d in devices if d["is_gateway"]]
    num_fog_nodes = max(len(gateways), 1)  # at least 1

    print(f"🌐 Default gateway: {default_gw}")
    print(f"🔵 Fog nodes (gateways): {num_fog_nodes} → {[g['ip'] for g in gateways]}")

    data = {
        "local_ip": local_ip,
        "network": get_network_range(),
        "num_devices": len(devices),
        "num_fog_nodes": num_fog_nodes,
        "default_gateway": default_gw,
        "devices": devices,
        "cpu_usage": cpu,
        "bandwidth": bandwidth,
        "execution_time": len(devices) * 10,
        "network_usage": bandwidth["recv_kbps"] + bandwidth["sent_kbps"],
        "loop_delay": sum(d["latency"] for d in devices) / max(len(devices), 1),
        "energy": {"local": cpu * 100},
        "cpu_delays": {"system": cpu}
    }

    base = os.path.dirname(os.path.abspath(__file__))
    with open(f"{base}/network_status.json", "w") as f:
        json.dump(data, f, indent=2)

    print(f"✅ Found {len(devices)} devices, {num_fog_nodes} fog node(s)")
    for d in devices:
        role = "FOG" if d["is_gateway"] else "DEV"
        print(f"  [{role}] {d['ip']} → {d['vendor']} ({d['latency']}ms)")
    return data

if __name__ == "__main__":
    scan()
