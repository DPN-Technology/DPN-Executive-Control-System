from fastapi import FastAPI, HTTPException, Header, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
import sqlite3, os, time, socket, smtplib, json, hashlib, secrets, subprocess
from email.message import EmailMessage

DPN_LEGACY_BACKEND_RETIRED = True
if DPN_LEGACY_BACKEND_RETIRED:
    raise RuntimeError('Legacy FastAPI backend is retired for security. Use secure_start.py / server_secure.py as the canonical ECS runtime.')

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(BASE_DIR)
DB_PATH = os.environ.get('DPN_DB', os.path.join(BASE_DIR, 'dpn_control.db'))
CEO_BOOT_CODE = os.environ.get('DPN_CEO_BOOT_CODE', 'admin')

app = FastAPI(title='DPN Executive Control System API', version='3.0')
app.add_middleware(CORSMiddleware, allow_origins=['*'], allow_credentials=True, allow_methods=['*'], allow_headers=['*'])

# ---------------- Database ----------------
def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def q(sql, params=(), one=False):
    conn = db(); cur = conn.execute(sql, params); rows = cur.fetchall(); conn.close()
    data = [dict(r) for r in rows]
    return data[0] if one and data else (None if one else data)

def execq(sql, params=()):
    conn = db(); cur = conn.execute(sql, params); conn.commit(); last = cur.lastrowid; conn.close(); return last

def now(): return time.strftime('%Y-%m-%d %H:%M:%S')
def hash_pw(p): return hashlib.sha256(p.encode()).hexdigest()
def make_token(): return secrets.token_urlsafe(32)

def init_db():
    conn = db(); c = conn.cursor()
    c.executescript('''
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT, role TEXT, clearance TEXT, email TEXT, extension TEXT, rfid TEXT, password_hash TEXT, status TEXT, is_ceo INTEGER DEFAULT 0, token TEXT);
    CREATE TABLE IF NOT EXISTS servers(id INTEGER PRIMARY KEY, name TEXT UNIQUE, host TEXT, port INTEGER DEFAULT 80, role TEXT, status TEXT, cpu REAL DEFAULT 0, ram REAL DEFAULT 0, latency_ms REAL DEFAULT 0, last_check TEXT);
    CREATE TABLE IF NOT EXISTS doors(id INTEGER PRIMARY KEY, name TEXT, controller_url TEXT, clearance_required TEXT, state TEXT, status TEXT, last_event TEXT);
    CREATE TABLE IF NOT EXISTS rfid_cards(id INTEGER PRIMARY KEY, card_uid TEXT UNIQUE, assigned_user_id INTEGER, clearance TEXT, status TEXT, issued TEXT);
    CREATE TABLE IF NOT EXISTS inventory(id INTEGER PRIMARY KEY, asset_tag TEXT UNIQUE, name TEXT, category TEXT, serial TEXT, assigned_to TEXT, location TEXT, status TEXT, notes TEXT);
    CREATE TABLE IF NOT EXISTS emails(id INTEGER PRIMARY KEY, sender TEXT, recipient TEXT, subject TEXT, body TEXT, status TEXT, created TEXT);
    CREATE TABLE IF NOT EXISTS alerts(id INTEGER PRIMARY KEY, source TEXT, severity TEXT, title TEXT, message TEXT, status TEXT, created TEXT);
    CREATE TABLE IF NOT EXISTS audit_logs(id INTEGER PRIMARY KEY, actor TEXT, action TEXT, details TEXT, created TEXT);
    CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
    ''')
    if not c.execute('SELECT id FROM users WHERE is_ceo=1').fetchone():
        token = make_token()
        c.execute('INSERT INTO users(name,role,clearance,email,extension,rfid,password_hash,status,is_ceo,token) VALUES(?,?,?,?,?,?,?,?,?,?)',
            ('Aaron Sherk (Diesel)','Chief Executive Officer','Purple','ceo@dpntechnology.com','0118','DPN-RFID-CEO-0118',hash_pw(CEO_BOOT_CODE),'Active',1,token))
    if not c.execute('SELECT id FROM users WHERE email=?',('coo@dpntechnology.com',)).fetchone():
        c.execute('INSERT INTO users(name,role,clearance,email,extension,rfid,password_hash,status,is_ceo) VALUES(?,?,?,?,?,?,?,?,?)',
            ('Brian Brosius (bbrosius)','Chief Operations Officer','Red','coo@dpntechnology.com','0117','DPN-RFID-COO-0117',hash_pw('changeme'),'Active',0))
    for s in [('DPN-117','127.0.0.1',80,'Application Server','Needs Components'),('DPN-118','127.0.0.1',80,'Database Server','Online'),('DPN-119','127.0.0.1',30120,'FiveM Server','Preparing Config'),('DPN-120','127.0.0.1',80,'Backup Server','W.I.P.'),('DPN-201','127.0.0.1',80,'Virtualization Host','W.I.P.'),('DPN-301','127.0.0.1',80,'Storage Server','W.I.P.')]:
        c.execute('INSERT OR IGNORE INTO servers(name,host,port,role,status,last_check) VALUES(?,?,?,?,?,?)',(*s,now()))
    for d in [('Main Entrance','','Red','Secured','Online'),('Server Room','','Purple','Locked','Online'),('CEO Suite','','Purple','Locked','Online'),('Warehouse','','Yellow','Secured','Online')]:
        c.execute('INSERT OR IGNORE INTO doors(name,controller_url,clearance_required,state,status) VALUES(?,?,?,?,?)',d)
    for item in [('RFID-CTRL-01','Main Entrance RFID Controller','Security','','Physical Security','Main Entrance','Operational',''),('NVR-01','Camera Recorder','Security','','CCTV','Server Room','Operational',''),('UPS-401','Critical Power UPS','Power','','CSOO','Server Room','Operational','')]:
        c.execute('INSERT OR IGNORE INTO inventory(asset_tag,name,category,serial,assigned_to,location,status,notes) VALUES(?,?,?,?,?,?,?,?)',item)
    conn.commit(); conn.close()
init_db()

def audit(actor, action, details=''):
    execq('INSERT INTO audit_logs(actor,action,details,created) VALUES(?,?,?,?)',(actor,action,details,now()))

# ---------------- Auth ----------------
class Login(BaseModel): email: str; password: str

def current_user(authorization: Optional[str] = Header(None)):
    if not authorization or not authorization.lower().startswith('bearer '): raise HTTPException(401, 'Missing bearer token')
    token = authorization.split(' ',1)[1]
    user = q('SELECT * FROM users WHERE token=? AND status="Active"',(token,),one=True)
    if not user: raise HTTPException(401, 'Invalid token')
    return user

def ceo_only(user=Depends(current_user)):
    if not user.get('is_ceo'): raise HTTPException(403, 'CEO control required')
    return user

@app.post('/api/login')
def login(data: Login):
    user = q('SELECT * FROM users WHERE email=?',(data.email,),one=True)
    if not user or user['password_hash'] != hash_pw(data.password): raise HTTPException(401, 'Invalid login')
    token = make_token(); execq('UPDATE users SET token=? WHERE id=?',(token,user['id']))
    audit(user['email'],'LOGIN','Successful login')
    return {'token':token,'user':{k:user[k] for k in ['id','name','role','clearance','email','extension','is_ceo']}}

# ---------------- Generic CRUD ----------------
TABLES = {'users','servers','doors','rfid_cards','inventory','emails','alerts','audit_logs'}
@app.get('/api/{table}')
def list_table(table: str, user=Depends(current_user)):
    if table not in TABLES: raise HTTPException(404,'Unknown table')
    return q(f'SELECT * FROM {table} ORDER BY id DESC')

@app.delete('/api/{table}/{item_id}')
def delete_table(table: str, item_id: int, user=Depends(ceo_only)):
    if table not in TABLES or table == 'audit_logs': raise HTTPException(404,'Unknown/deletion-protected table')
    execq(f'DELETE FROM {table} WHERE id=?',(item_id,)); audit(user['email'],'DELETE',f'{table} #{item_id}'); return {'ok':True}

class ServerIn(BaseModel): name:str; host:str='127.0.0.1'; port:int=80; role:str='Server'; status:str='Unknown'
@app.post('/api/servers')
def add_server(s:ServerIn, user=Depends(ceo_only)):
    i=execq('INSERT INTO servers(name,host,port,role,status,last_check) VALUES(?,?,?,?,?,?)',(s.name,s.host,s.port,s.role,s.status,now())); audit(user['email'],'ADD_SERVER',s.name); return {'id':i}

class DoorIn(BaseModel): name:str; controller_url:str=''; clearance_required:str='Red'; state:str='Secured'; status:str='Online'
@app.post('/api/doors')
def add_door(d:DoorIn, user=Depends(ceo_only)):
    i=execq('INSERT INTO doors(name,controller_url,clearance_required,state,status) VALUES(?,?,?,?,?)',(d.name,d.controller_url,d.clearance_required,d.state,d.status)); audit(user['email'],'ADD_DOOR',d.name); return {'id':i}

class InventoryIn(BaseModel): asset_tag:str; name:str; category:str='General'; serial:str=''; assigned_to:str=''; location:str=''; status:str='Operational'; notes:str=''
@app.post('/api/inventory')
def add_inventory(x:InventoryIn, user=Depends(current_user)):
    i=execq('INSERT INTO inventory(asset_tag,name,category,serial,assigned_to,location,status,notes) VALUES(?,?,?,?,?,?,?,?)',(x.asset_tag,x.name,x.category,x.serial,x.assigned_to,x.location,x.status,x.notes)); audit(user['email'],'ADD_INVENTORY',x.asset_tag); return {'id':i}

class UserIn(BaseModel): name:str; role:str; clearance:str='Green'; email:str; extension:str=''; rfid:str=''; password:str='changeme'; status:str='Active'; is_ceo:int=0
@app.post('/api/users')
def add_user(u:UserIn, user=Depends(ceo_only)):
    i=execq('INSERT INTO users(name,role,clearance,email,extension,rfid,password_hash,status,is_ceo) VALUES(?,?,?,?,?,?,?,?,?)',(u.name,u.role,u.clearance,u.email,u.extension,u.rfid,hash_pw(u.password),u.status,u.is_ceo)); audit(user['email'],'ADD_USER',u.email); return {'id':i}

# ---------------- Monitoring ----------------
def tcp_check(host, port, timeout=1.5):
    start=time.time()
    try:
        with socket.create_connection((host, int(port)), timeout=timeout):
            return True, round((time.time()-start)*1000,2)
    except Exception:
        return False, 0

@app.post('/api/monitor/check')
def monitor_check(user=Depends(current_user)):
    servers = q('SELECT * FROM servers')
    results=[]
    for s in servers:
        ok, latency = tcp_check(s['host'], s['port'])
        status = 'Online' if ok else 'Offline / Unreachable'
        execq('UPDATE servers SET status=?, latency_ms=?, last_check=? WHERE id=?',(status,latency,now(),s['id']))
        if not ok:
            execq('INSERT INTO alerts(source,severity,title,message,status,created) VALUES(?,?,?,?,?,?)',(s['name'],'High','Server unreachable',f'{s["host"]}:{s["port"]} did not respond','Open',now()))
        results.append({'name':s['name'],'host':s['host'],'port':s['port'],'status':status,'latency_ms':latency})
    audit(user['email'],'MONITOR_CHECK',f'Checked {len(results)} servers')
    return results

@app.get('/api/monitor/local')
def local_monitor(user=Depends(current_user)):
    # No external dependencies: uses OS commands where available.
    loadavg = os.getloadavg()[0] if hasattr(os, 'getloadavg') else 0
    disk = subprocess.getoutput('df -h . | tail -1').split()
    return {'host':socket.gethostname(),'load_1m':loadavg,'disk':disk,'time':now()}

# ---------------- RFID / Door control ----------------
class RFIDEvent(BaseModel): card_uid:str; door_id:int; event:str='scan'
CLEARANCE_RANK={'Green':1,'Yellow':2,'Red':3,'Purple':4}
@app.post('/api/rfid/scan')
def rfid_scan(ev:RFIDEvent, user=Depends(current_user)):
    card = q('SELECT * FROM rfid_cards WHERE card_uid=?',(ev.card_uid,),one=True)
    door = q('SELECT * FROM doors WHERE id=?',(ev.door_id,),one=True)
    if not door: raise HTTPException(404,'Door not found')
    allowed = False; reason='Card not found'
    if card and card['status']=='Active':
        allowed = CLEARANCE_RANK.get(card['clearance'],0) >= CLEARANCE_RANK.get(door['clearance_required'],99)
        reason = 'Access granted' if allowed else 'Insufficient clearance'
    execq('UPDATE doors SET last_event=?, state=? WHERE id=?',(f'{now()} {ev.card_uid}: {reason}', 'Unlocked' if allowed else door['state'], door['id']))
    execq('INSERT INTO alerts(source,severity,title,message,status,created) VALUES(?,?,?,?,?,?)',(door['name'],'Low' if allowed else 'High','RFID Access Event',reason,'Closed' if allowed else 'Open',now()))
    audit(user['email'],'RFID_SCAN',f'{ev.card_uid} at {door["name"]}: {reason}')
    return {'allowed':allowed,'reason':reason,'door':door['name']}

class DoorCommand(BaseModel): command:str=Field(pattern='^(lock|unlock|secure)$')
@app.post('/api/doors/{door_id}/command')
def door_command(door_id:int, cmd:DoorCommand, user=Depends(ceo_only)):
    state = {'lock':'Locked','unlock':'Unlocked','secure':'Secured'}[cmd.command]
    execq('UPDATE doors SET state=?, last_event=? WHERE id=?',(state,f'{now()} CEO command: {cmd.command}',door_id))
    audit(user['email'],'DOOR_COMMAND',f'Door #{door_id} {cmd.command}')
    return {'ok':True,'state':state}

# ---------------- Email ----------------
class SendMail(BaseModel): recipient:str; subject:str; body:str; sender:str='ceo@dpntechnology.com'
@app.post('/api/email/send')
def send_mail(m:SendMail, user=Depends(ceo_only)):
    smtp_host=os.environ.get('DPN_SMTP_HOST')
    status='Queued/Logged'
    if smtp_host:
        msg=EmailMessage(); msg['From']=m.sender; msg['To']=m.recipient; msg['Subject']=m.subject; msg.set_content(m.body)
        with smtplib.SMTP(smtp_host, int(os.environ.get('DPN_SMTP_PORT','587'))) as s:
            if os.environ.get('DPN_SMTP_TLS','1')=='1': s.starttls()
            if os.environ.get('DPN_SMTP_USER'): s.login(os.environ['DPN_SMTP_USER'], os.environ.get('DPN_SMTP_PASS',''))
            s.send_message(msg)
        status='Sent'
    execq('INSERT INTO emails(sender,recipient,subject,body,status,created) VALUES(?,?,?,?,?,?)',(m.sender,m.recipient,m.subject,m.body,status,now()))
    audit(user['email'],'EMAIL_SEND',f'{m.recipient}: {status}')
    return {'status':status}

# ---------------- CEO emergency control ----------------
@app.post('/api/ceo/lockdown')
def lockdown(user=Depends(ceo_only)):
    execq('UPDATE doors SET state="Locked", last_event=?',(f'{now()} CEO ERT LOCKDOWN',))
    execq('INSERT INTO alerts(source,severity,title,message,status,created) VALUES(?,?,?,?,?,?)',('CEO Command','Critical','ERT Code Red Lockdown','All managed doors locked by CEO command','Open',now()))
    audit(user['email'],'CEO_LOCKDOWN','All doors locked')
    return {'ok':True,'message':'ERT Code Red lockdown activated'}

@app.post('/api/ceo/revoke/{user_id}')
def revoke(user_id:int, user=Depends(ceo_only)):
    execq('UPDATE users SET status="Revoked", token=NULL WHERE id=?',(user_id,))
    audit(user['email'],'CEO_REVOKE',f'User #{user_id} revoked')
    return {'ok':True}

# Serve frontend
FRONTEND = os.path.join(ROOT_DIR, 'frontend')
app.mount('/static', StaticFiles(directory=FRONTEND), name='static')
@app.get('/')
def home(): return FileResponse(os.path.join(FRONTEND, 'control.html'))
@app.get('/{frontend_file:path}')
def frontend_asset(frontend_file: str):
    # v18.28: allow direct /control.js and /dpn_v18_*.js requests when using FastAPI backend directly.
    safe=os.path.abspath(os.path.join(FRONTEND, frontend_file))
    root=os.path.abspath(FRONTEND)
    if safe.startswith(root) and os.path.isfile(safe):
        return FileResponse(safe)
    raise HTTPException(status_code=404, detail='File not found')
