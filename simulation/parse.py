import re
import json
import sys

with open("output.txt", "r") as f:
    content = f.read()

data = {}

# Accept params from command line
data["num_fog_nodes"] = int(sys.argv[1]) if len(sys.argv) > 1 else 3
data["num_devices"] = int(sys.argv[2]) if len(sys.argv) > 2 else 9

# Execution time
match = re.search(r"EXECUTION TIME\s*:\s*(\d+)", content)
data["execution_time"] = float(match.group(1)) if match else 0

# Network usage
match = re.search(r"Total network usage\s*=\s*([\d.]+)", content)
data["network_usage"] = float(match.group(1)) if match else 0

# Loop delay
match = re.search(r"\[.*?\]\s*--->\s*([\d.]+)", content)
data["loop_delay"] = float(match.group(1)) if match else 0

# CPU delays
cpu_delays = {}
for match in re.finditer(r"(\w+)\s*--->\s*([\d.]+)", content):
    cpu_delays[match.group(1)] = float(match.group(2))
data["cpu_delays"] = cpu_delays

# Energy per node
energy = {}
for match in re.finditer(r"([\w\-]+)\s*:\s*Energy Consumed\s*=\s*([\d.]+)", content):
    energy[match.group(1)] = float(match.group(2))
data["energy"] = energy

with open("results.json", "w") as f:
    json.dump(data, f, indent=2)

print("✅ results.json created!")
print(json.dumps(data, indent=2))
