#!/usr/bin/env python3
"""
DPN Server Monitoring Client v10
- Reports hostname, IP, OS, CPU/RAM/disk, uptime, and service snapshot.
- Polls DPN Control for queued commands: restart, shutdown, start/status, isolate_wan/restore_wan, isolate_network/restore_network.
- By default, dangerous power/network commands are SAFE/LOG ONLY.
  Enable real power actions by setting DPN_ALLOW_POWER_COMMANDS=1.
  Enable ISP/WAN isolation by setting DPN_ALLOW_NETWORK_ISOLATION=1 and DPN_WAN_INTERFACE to the WAN adapter name.
  Enable internal server/PC network isolation by setting DPN_ALLOW_INTERNAL_NETWORK_ISOLATION=1 and DPN_LAN_INTERFACE to the LAN adapter name.
"""
import argparse, json, os, platform, socket, subprocess, time, urllib.request, urllib.error, urllib.parse

def _read_http_error(e):
    try:
        return e.read().decode(errors='replace')
    except Exception:
        return ''

def post_json(url, key, payload):
    data=json.dumps(payload).encode()
    req=urllib.request.Request(url, data=data, headers={'Content-Type':'application/json','X-DPN-Agent-Key':key}, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return json.loads(r.read().decode() or '{}')
    except urllib.error.HTTPError as e:
        body=_read_http_error(e)
        if e.code==403:
            raise SystemExit('403 Forbidden: ECS rejected this agent key. Make DPN_AGENT_API_KEY match in BOTH ECS .env and AGENT_SETUP/agent-config.env, then restart ECS and the agent. Server response: '+body)
        raise

def get_json(url, key):
    req=urllib.request.Request(url, headers={'X-DPN-Agent-Key':key})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return json.loads(r.read().decode() or '[]')
    except urllib.error.HTTPError as e:
        body=_read_http_error(e)
        if e.code==403:
            raise SystemExit('403 Forbidden: ECS rejected this agent key. Make DPN_AGENT_API_KEY match in BOTH ECS .env and AGENT_SETUP/agent-config.env, then restart ECS and the agent. Server response: '+body)
        raise

def _to_float(value, default=0):
    try:
        txt=str(value).strip().replace('%','').replace(',','.')
        if not txt:
            return default
        return float(txt.splitlines()[-1].strip())
    except Exception:
        return default

def metrics():
    """Return CPU/RAM/Disk percentages. Uses psutil when available, with OS command fallbacks."""
    try:
        import psutil
        disk_path=os.environ.get('DPN_DISK_PATH','C:\\' if os.name=='nt' else '/')
        return round(float(psutil.cpu_percent(interval=0.5)),2), round(float(psutil.virtual_memory().percent),2), round(float(psutil.disk_usage(disk_path).percent),2)
    except Exception:
        pass
    cpu=ram=disk=0
    try:
        if os.name=='nt':
            cpu=_to_float(subprocess.getoutput('powershell -NoProfile -ExecutionPolicy Bypass -Command "[math]::Round((Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average,2)"'))
            ram=_to_float(subprocess.getoutput('powershell -NoProfile -ExecutionPolicy Bypass -Command "$os=Get-CimInstance Win32_OperatingSystem; [math]::Round((($os.TotalVisibleMemorySize-$os.FreePhysicalMemory)/$os.TotalVisibleMemorySize)*100,2)"'))
            # WMIC fallback: parse FreeSpace and Size for C: drive.
            out=subprocess.getoutput('wmic logicaldisk where "DeviceID=\'C:\'" get FreeSpace,Size /value')
            vals={}
            for line in out.splitlines():
                if '=' in line:
                    k,v=line.split('=',1); vals[k.strip().lower()]=_to_float(v.strip())
            size=vals.get('size',0); free=vals.get('freespace',0)
            disk=round(((size-free)/size)*100,2) if size else 0
        else:
            cpu=_to_float(subprocess.getoutput("awk '{print ($1+$3)*100/($1+$3+$4)}' /proc/stat 2>/dev/null | head -1"))
            ram=_to_float(subprocess.getoutput("free | awk '/Mem:/ {print $3/$2*100}'"))
            disk=_to_float(subprocess.getoutput("df / | awk 'END{gsub(/%/,\"\",$5); print $5}'"))
    except Exception as e:
        print('metrics error', e)
    return round(cpu,2), round(ram,2), round(disk,2)

def ping_control(base_url):
    try:
        u=urllib.parse.urlparse(base_url)
        host=u.hostname or 'localhost'
        port=u.port or (443 if u.scheme=='https' else 80)
        start=time.time()
        with socket.create_connection((host, port), timeout=3):
            return round((time.time()-start)*1000,2)
    except Exception:
        return 0

def run_power(command):
    if command in ('isolate_wan','restore_wan'):
        return run_network_isolation(command)
    if command in ('isolate_network','restore_network'):
        return run_internal_network_isolation(command)
    allow=os.environ.get('DPN_ALLOW_POWER_COMMANDS','0')=='1'
    if not allow:
        return {'safe_mode':True,'message':f'{command} received but not executed. Set DPN_ALLOW_POWER_COMMANDS=1 to allow.'}
    if command=='restart':
        cmd=['shutdown','/r','/t','10'] if os.name=='nt' else ['sudo','shutdown','-r','+1']
    elif command=='shutdown':
        cmd=['shutdown','/s','/t','10'] if os.name=='nt' else ['sudo','shutdown','-h','+1']
    elif command=='start':
        return {'message':'Start command requires Wake-on-LAN/IPMI integration. No local start action executed.'}
    else:
        return {'message':'Status command acknowledged.'}
    subprocess.Popen(cmd)
    return {'executed':True,'cmd':' '.join(cmd)}

def run_network_isolation(command):
    allow=os.environ.get('DPN_ALLOW_NETWORK_ISOLATION','0')=='1'
    iface=os.environ.get('DPN_WAN_INTERFACE','').strip()
    if not allow:
        return {'safe_mode':True,'message':f'{command} received but not executed. Set DPN_ALLOW_NETWORK_ISOLATION=1 and DPN_WAN_INTERFACE to enable ISP/WAN isolation.'}
    if not iface:
        return {'executed':False,'error':'DPN_WAN_INTERFACE is not set. Set it to the WAN adapter/interface connected to the ISP.'}
    if os.name=='nt':
        state='disabled' if command=='isolate_wan' else 'enabled'
        cmd=['netsh','interface','set','interface',iface,'admin='+state]
    else:
        state='down' if command=='isolate_wan' else 'up'
        cmd=['sudo','ip','link','set',iface,state]
    subprocess.Popen(cmd)
    return {'executed':True,'command':command,'interface':iface,'cmd':' '.join(cmd),'warning':'This affects the configured WAN/ISP interface only.'}


def run_internal_network_isolation(command):
    allow=os.environ.get('DPN_ALLOW_INTERNAL_NETWORK_ISOLATION','0')=='1'
    iface=os.environ.get('DPN_LAN_INTERFACE','').strip()
    if not allow:
        return {'safe_mode':True,'message':f'{command} received but not executed. Set DPN_ALLOW_INTERNAL_NETWORK_ISOLATION=1 and DPN_LAN_INTERFACE to enable server/PC network isolation.'}
    if not iface:
        return {'executed':False,'error':'DPN_LAN_INTERFACE is not set. Set it to the LAN adapter/interface used by this server or PC.'}
    if os.name=='nt':
        state='disabled' if command=='isolate_network' else 'enabled'
        cmd=['netsh','interface','set','interface',iface,'admin='+state]
    else:
        state='down' if command=='isolate_network' else 'up'
        cmd=['sudo','ip','link','set',iface,state]
    subprocess.Popen(cmd)
    return {'executed':True,'command':command,'interface':iface,'cmd':' '.join(cmd),'warning':'This affects only the configured LAN interface on this monitored system.'}

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--server', default=os.environ.get('DPN_CONTROL_URL','http://localhost:8080'))
    ap.add_argument('--agent-id', default=os.environ.get('DPN_AGENT_ID') or socket.gethostname())
    ap.add_argument('--key', default=os.environ.get('DPN_AGENT_API_KEY','DPN-AGENT-CHANGE-ME'))
    ap.add_argument('--interval', type=int, default=5)
    args=ap.parse_args()
    base=args.server.rstrip('/api').rstrip('/')+'/api'
    hostname=socket.gethostname()
    ip=socket.gethostbyname(hostname)
    post_json(base+'/agent/register', args.key, {'agent_id':args.agent_id,'hostname':hostname,'ip':ip,'os':platform.platform(),'version':'v10'})
    print(f'DPN client online: {args.agent_id} -> {base}')
    while True:
        cpu,ram,disk=metrics()
        payload={'agent_id':args.agent_id,'hostname':hostname,'ip':ip,'os':platform.platform(),'version':'v10.9','status':'Online','cpu':cpu,'ram':ram,'disk':disk,'ping_ms':ping_control(args.server),'uptime':str(time.time()),'services':{'client':'running'}}
        try: post_json(base+'/agent/heartbeat', args.key, payload)
        except Exception as e: print('heartbeat error', e)
        try:
            for cmd in get_json(base+'/agent/commands?agent_id='+args.agent_id, args.key):
                result=run_power(cmd.get('command','status'))
                post_json(base+'/agent/command-result', args.key, {'command_id':cmd['id'],'status':'Completed','result':result})
                print('command',cmd.get('command'),result)
        except Exception as e: print('command error', e)
        time.sleep(args.interval)
if __name__=='__main__': main()
