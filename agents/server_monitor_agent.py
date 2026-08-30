"""DPN Server Monitoring Agent
Install this on Windows/Linux servers you want monitored.
It sends CPU/RAM/Disk/service status to the DPN Executive Control System.
No external pip packages required.
"""
import json, os, platform, socket, subprocess, time, urllib.request

DPN_SERVER_URL=os.environ.get('DPN_SERVER_URL','http://127.0.0.1:8080')
DPN_AGENT_KEY=os.environ.get('DPN_AGENT_KEY','DPN-AGENT-CHANGE-ME')
AGENT_ID=os.environ.get('DPN_AGENT_ID',socket.gethostname())
INTERVAL=int(os.environ.get('DPN_AGENT_INTERVAL','30'))
SERVICES=[s.strip() for s in os.environ.get('DPN_WATCH_SERVICES','').split(',') if s.strip()]

def run(cmd):
    try: return subprocess.check_output(cmd, shell=True, text=True, stderr=subprocess.DEVNULL, timeout=8).strip()
    except Exception: return ''

def metric_windows():
    cpu=run('wmic cpu get loadpercentage /value').split('=')[-1].strip() or '0'
    mem=run('wmic OS get FreePhysicalMemory,TotalVisibleMemorySize /Value')
    vals={}
    for line in mem.splitlines():
        if '=' in line:
            k,v=line.split('=',1); vals[k]=float(v or 0)
    ram=0 if not vals.get('TotalVisibleMemorySize') else round(100-(vals.get('FreePhysicalMemory',0)/vals['TotalVisibleMemorySize']*100),2)
    disk=run('powershell -NoProfile -Command "[math]::Round((Get-PSDrive C).Used/((Get-PSDrive C).Used+(Get-PSDrive C).Free)*100,2)"') or '0'
    return float(cpu or 0), float(ram or 0), float(disk or 0)

def metric_linux():
    load=os.getloadavg()[0] if hasattr(os,'getloadavg') else 0
    cpu=min(round(load*25,2),100)
    free=run("free | awk '/Mem:/ {print $3/$2 * 100.0}'") or '0'
    disk=run("df / | awk 'END{gsub(/%/,\"\",$5); print $5}'") or '0'
    return float(cpu), float(free), float(disk)

def service_status(name):
    if os.name=='nt':
        out=run(f'sc query "{name}"')
        return 'Running' if 'RUNNING' in out else ('Stopped' if out else 'Unknown')
    out=run(f'systemctl is-active {name}')
    return out or 'Unknown'

def send(payload):
    data=json.dumps(payload).encode()
    req=urllib.request.Request(DPN_SERVER_URL.rstrip()+'/api/agent/heartbeat', data=data, headers={'Content-Type':'application/json','X-DPN-Agent-Key':DPN_AGENT_KEY}, method='POST')
    with urllib.request.urlopen(req, timeout=10) as r:
        return r.read().decode()

print('DPN agent started. Target:', DPN_SERVER_URL)
while True:
    cpu,ram,disk = metric_windows() if os.name=='nt' else metric_linux()
    payload={
        'agent_id':AGENT_ID,
        'hostname':socket.gethostname(),
        'ip':socket.gethostbyname(socket.gethostname()),
        'os':platform.platform(),
        'version':'1.0',
        'status':'Online',
        'cpu':cpu,'ram':ram,'disk':disk,
        'uptime':run('net stats workstation | find "Statistics since"' if os.name=='nt' else 'uptime -p'),
        'services':{svc:service_status(svc) for svc in SERVICES}
    }
    try: print(send(payload))
    except Exception as e: print('agent send failed:', e)
    time.sleep(INTERVAL)
