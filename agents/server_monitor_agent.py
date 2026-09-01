"""DPN Server Monitoring Agent.

Install this on Windows/Linux servers you want monitored. It sends CPU/RAM/Disk
and service status to the DPN Executive Control System without invoking a shell.
"""
from __future__ import annotations

import json
import os
import platform
import shutil
import socket
import subprocess
import time
import urllib.request

DPN_SERVER_URL = os.environ.get("DPN_SERVER_URL", "http://127.0.0.1:8080").strip()
DPN_AGENT_KEY = os.environ.get("DPN_AGENT_KEY", "").strip()
AGENT_ID = os.environ.get("DPN_AGENT_ID", socket.gethostname()).strip() or socket.gethostname()
INTERVAL = max(5, int(os.environ.get("DPN_AGENT_INTERVAL", "30")))
SERVICES = [s.strip() for s in os.environ.get("DPN_WATCH_SERVICES", "").split(",") if s.strip()]

if not DPN_AGENT_KEY:
    raise SystemExit("DPN_AGENT_KEY is required; refusing to start with a repository-known credential.")


def run(args: list[str]) -> str:
    """Execute a fixed executable + argument array without a command shell."""
    try:
        return subprocess.check_output(
            args,
            shell=False,
            text=True,
            stderr=subprocess.DEVNULL,
            timeout=8,
        ).strip()
    except (OSError, subprocess.SubprocessError):
        return ""


def metric_windows() -> tuple[float, float, float]:
    cpu_out = run(["wmic", "cpu", "get", "loadpercentage", "/value"])
    cpu = cpu_out.split("=")[-1].strip() if "=" in cpu_out else "0"

    mem = run(["wmic", "OS", "get", "FreePhysicalMemory,TotalVisibleMemorySize", "/Value"])
    vals: dict[str, float] = {}
    for line in mem.splitlines():
        if "=" not in line:
            continue
        key, value = line.split("=", 1)
        try:
            vals[key] = float(value or 0)
        except ValueError:
            vals[key] = 0.0
    total = vals.get("TotalVisibleMemorySize", 0.0)
    free = vals.get("FreePhysicalMemory", 0.0)
    ram = 0.0 if total <= 0 else round(100.0 - (free / total * 100.0), 2)

    ps_command = "[math]::Round((Get-PSDrive C).Used/((Get-PSDrive C).Used+(Get-PSDrive C).Free)*100,2)"
    disk = run(["powershell", "-NoProfile", "-NonInteractive", "-Command", ps_command]) or "0"
    return float(cpu or 0), float(ram or 0), float(disk or 0)


def metric_linux() -> tuple[float, float, float]:
    load = os.getloadavg()[0] if hasattr(os, "getloadavg") else 0.0
    cpu = min(round(load * 25.0, 2), 100.0)

    mem_total = 0.0
    mem_available = 0.0
    try:
        with open("/proc/meminfo", "r", encoding="utf-8") as handle:
            for line in handle:
                key, _, raw = line.partition(":")
                if key not in {"MemTotal", "MemAvailable"}:
                    continue
                value = raw.strip().split()[0]
                if key == "MemTotal":
                    mem_total = float(value)
                else:
                    mem_available = float(value)
    except (OSError, ValueError, IndexError):
        pass
    ram = 0.0 if mem_total <= 0 else round(100.0 - (mem_available / mem_total * 100.0), 2)

    usage = shutil.disk_usage("/")
    disk = 0.0 if usage.total <= 0 else round(usage.used / usage.total * 100.0, 2)
    return float(cpu), float(ram), float(disk)


def service_status(name: str) -> str:
    if os.name == "nt":
        out = run(["sc", "query", name])
        return "Running" if "RUNNING" in out else ("Stopped" if out else "Unknown")
    out = run(["systemctl", "is-active", name])
    return out or "Unknown"


def uptime() -> str:
    if os.name == "nt":
        output = run(["net", "stats", "workstation"])
        for line in output.splitlines():
            if "statistics since" in line.lower():
                return line.strip()
        return ""
    return run(["uptime", "-p"])


def send(payload: dict[str, object]) -> str:
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        DPN_SERVER_URL.rstrip("/") + "/api/agent/heartbeat",
        data=data,
        headers={"Content-Type": "application/json", "X-DPN-Agent-Key": DPN_AGENT_KEY},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=10) as response:
        return response.read().decode("utf-8")


print("DPN agent started. Target:", DPN_SERVER_URL)
while True:
    cpu, ram, disk = metric_windows() if os.name == "nt" else metric_linux()
    payload = {
        "agent_id": AGENT_ID,
        "hostname": socket.gethostname(),
        "ip": socket.gethostbyname(socket.gethostname()),
        "os": platform.platform(),
        "version": "1.1",
        "status": "Online",
        "cpu": cpu,
        "ram": ram,
        "disk": disk,
        "uptime": uptime(),
        "services": {service: service_status(service) for service in SERVICES},
    }
    try:
        print(send(payload))
    except Exception as exc:
        print("agent send failed:", exc)
    time.sleep(INTERVAL)
