import os, json, sqlite3, time, socket, hashlib, secrets, subprocess, smtplib, mimetypes, uuid, base64, datetime
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from email.message import EmailMessage
from urllib.parse import urlparse, parse_qs

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND = os.path.join(ROOT_DIR, 'frontend')
DATA_DIR = os.environ.get('DPN_DATA_DIR', os.path.join(ROOT_DIR, 'data'))
os.makedirs(DATA_DIR, exist_ok=True)
DB_PATH = os.environ.get('DPN_DB', os.path.join(DATA_DIR, 'dpn_control.db'))
BACKUP_DIR = os.environ.get('DPN_BACKUP_DIR', os.path.join(DATA_DIR, 'backups'))
os.makedirs(BACKUP_DIR, exist_ok=True)
SECURITY_DIR=os.environ.get('DPN_SECURITY_DIR', os.path.join(DATA_DIR, 'security'))
os.makedirs(SECURITY_DIR, exist_ok=True)
MASTER_KEY_FILE=os.path.join(SECURITY_DIR, 'master.key')
DB_TIMEOUT = float(os.environ.get('DPN_DB_TIMEOUT', '30'))
CEO_BOOT_CODE = os.environ.get('DPN_CEO_BOOT_CODE', 'admin')
CLEARANCE_RANK={'Green':1,'Yellow':2,'Red':3,'Purple':4}

# ---- DPN v18.8 ENV FORCE LOADER ----
def _load_local_env():
    """Load .env from the same folder as server.py before reading settings."""
    import os
    from pathlib import Path
    env_path = Path(__file__).resolve().parent / '.env'
    if not env_path.exists():
        return
    for raw in env_path.read_text(encoding='utf-8', errors='ignore').splitlines():
        line = raw.strip()
        if not line or line.startswith('#') or '=' not in line:
            continue
        k, v = line.split('=', 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k:
            os.environ[k] = v
_load_local_env()
# ---- END DPN v18.8 ENV FORCE LOADER ----

AGENT_API_KEY=os.environ.get('DPN_AGENT_API_KEY','DPN-AGENT-CHANGE-ME')
TABLES={'users','servers','doors','rfid_cards','inventory','emails','email_attachments','alerts','audit_logs','agent_hosts','integrations','webhook_events','door_events','agent_commands','rfid_access','webhook_rules','cctv_cameras','cctv_events','settings','section_clears','company_documents','company_document_folders','watchtower_nodes'}

# v18.11 server-side micro-cache for heavy dashboard summary calls.
SUMMARY_CACHE = {}
SECTION_COUNTS_CACHE = {}

def db():
    conn=sqlite3.connect(DB_PATH, timeout=DB_TIMEOUT)
    conn.row_factory=sqlite3.Row
    conn.execute('PRAGMA journal_mode=WAL')
    conn.execute('PRAGMA synchronous=NORMAL')
    conn.execute('PRAGMA temp_store=MEMORY')
    conn.execute('PRAGMA cache_size=-20000')
    conn.execute('PRAGMA foreign_keys=ON')
    conn.execute('PRAGMA busy_timeout=30000')
    return conn

def q(sql, params=(), one=False):
    conn=db(); cur=conn.execute(sql, params); rows=cur.fetchall(); conn.close(); data=[dict(r) for r in rows]
    return data[0] if one and data else (None if one else data)

def execq(sql, params=()):
    conn=db(); cur=conn.execute(sql, params); conn.commit(); last=cur.lastrowid; conn.close(); return last

def now(): return time.strftime('%Y-%m-%d %H:%M:%S')


# ---- DPN v18.41 event-feed helpers ----
def _table_columns(table):
    try:
        conn=db(); cols=[r[1] for r in conn.execute(f'PRAGMA table_info({table})').fetchall()]; conn.close(); return set(cols)
    except Exception:
        return set()

def _insert_dynamic(table, values):
    cols=_table_columns(table)
    payload={k:v for k,v in (values or {}).items() if k in cols}
    if not payload: return 0
    keys=list(payload.keys())
    sql=f"INSERT INTO {table}({','.join(keys)}) VALUES({','.join('?' for _ in keys)})"
    return execq(sql, tuple(payload[k] for k in keys))

def _rfid_actor(card_uid):
    if not card_uid: return {}
    try:
        row=q('''SELECT u.id,u.name,u.email,u.role,u.clearance,rc.card_uid
                 FROM rfid_cards rc LEFT JOIN users u ON u.id=rc.assigned_user_id
                 WHERE rc.card_uid=?''',(card_uid,),one=True)
        return row or {}
    except Exception:
        return {}

def log_door_event(door=None, card_uid='', method='Manual', event_action='event', command='', decision='Logged', reason='', actor_user=None, source='ECS', payload=None, status=''):
    """Write a rich Door Events feed row while staying compatible with older DB schemas."""
    try:
        door=door or {}
        actor=actor_user if isinstance(actor_user,dict) else {}
        card_actor=_rfid_actor(card_uid) if card_uid else {}
        actor_name=(card_actor.get('name') or actor.get('name') or actor.get('email') or source or 'System')
        actor_email=(card_actor.get('email') or actor.get('email') or '')
        door_id=int((door.get('id') if isinstance(door,dict) else 0) or 0)
        door_name=(door.get('name') if isinstance(door,dict) else '') or ''
        result=status or decision or 'Logged'
        details={
            'door_id':door_id,'door_name':door_name,'card_uid':card_uid or '',
            'method':method,'event_action':event_action,'command':command,
            'decision':decision,'reason':reason,'actor_name':actor_name,'actor_email':actor_email,
            'source':source,'payload':payload or {}
        }
        row={
            'door_id':door_id,
            'door_name':door_name,
            'card_uid':card_uid or '',
            'actor_name':actor_name,
            'actor_email':actor_email,
            'method':method,
            'event_action':event_action,
            'command':command,
            'decision':decision,
            'status':result,
            'source':source,
            'reason':reason or json.dumps(details)[:900],
            'details':json.dumps(details)[:4000],
            'created':now(),
            'attention_cleared': 0 if str(decision).lower() in ('denied','failed','blocked','forced','emergency') else 1
        }
        return _insert_dynamic('door_events',row)
    except Exception as e:
        print('v18.41 door event log failed', e)
        return 0

def log_webhook_event(source='ECS', event_type='event', payload=None, status='Received', severity='', title='', message='', integration_id=0, integration_name='', endpoint='', actor=''):
    """Write a rich Webhook Events feed row for webhook receiver and integration actions."""
    try:
        payload=payload if payload is not None else {}
        if not isinstance(payload,(dict,list,str,int,float,bool)):
            payload=str(payload)
        payload_json=json.dumps(payload) if not isinstance(payload,str) else payload
        if not title and isinstance(payload,dict): title=str(payload.get('title',''))
        if not message and isinstance(payload,dict): message=str(payload.get('message','') or payload.get('details',''))
        if not severity and isinstance(payload,dict): severity=str(payload.get('severity',''))
        row={
            'source':source or 'ECS',
            'event_type':event_type or 'event',
            'payload':payload_json[:20000],
            'status':status or 'Received',
            'severity':severity or '',
            'title':title or '',
            'message':message or '',
            'integration_id':int(integration_id or 0),
            'integration_name':integration_name or '',
            'endpoint':endpoint or '',
            'actor':actor or '',
            'details':payload_json[:4000],
            'created':now(),
            'attention_cleared': 0 if str(status or '').lower() not in ('closed','processed','ok') else 1
        }
        return _insert_dynamic('webhook_events',row)
    except Exception as e:
        print('v18.41 webhook event log failed', e)
        return 0

# ---- END DPN v18.41 event-feed helpers ----


# ---- DPN v18.36 live device runtime helpers ----
SERVER_HEARTBEAT_TIMEOUT=int(os.environ.get('DPN_SERVER_HEARTBEAT_TIMEOUT','90'))
AGENT_HEARTBEAT_TIMEOUT=int(os.environ.get('DPN_AGENT_HEARTBEAT_TIMEOUT', str(SERVER_HEARTBEAT_TIMEOUT)))
CCTV_HEARTBEAT_TIMEOUT=int(os.environ.get('DPN_CCTV_HEARTBEAT_TIMEOUT','90'))
DOOR_HEARTBEAT_TIMEOUT=int(os.environ.get('DPN_DOOR_HEARTBEAT_TIMEOUT','90'))
WATCHTOWER_HEARTBEAT_TIMEOUT=int(os.environ.get('DPN_WATCHTOWER_HEARTBEAT_TIMEOUT','120'))

def parse_time(value):
    if not value: return None
    value=str(value).strip().replace('T',' ')[:19]
    for fmt in ('%Y-%m-%d %H:%M:%S','%Y-%m-%d'):
        try: return datetime.datetime.strptime(value,fmt)
        except Exception: pass
    return None

def seconds_since(value):
    ts=parse_time(value)
    if not ts: return 10**9
    return max(0,(datetime.datetime.now()-ts).total_seconds())

def is_recent(value, timeout_seconds):
    return seconds_since(value) <= int(timeout_seconds or 90)

def invalidate_runtime_caches():
    try: SUMMARY_CACHE.clear()
    except Exception: pass
    try: SECTION_COUNTS_CACHE.clear()
    except Exception: pass

def apply_due_door_autolocks():
    """Lock doors whose auto-lock timer has expired. Runs opportunistically on API requests."""
    try:
        due=q('SELECT id,name FROM doors WHERE COALESCE(auto_lock_enabled,1)=1 AND COALESCE(auto_lock_due,"")!="" AND auto_lock_due <= ? AND LOWER(COALESCE(state,""))="unlocked"',(now(),))
        for d in due:
            execq('UPDATE doors SET state=?, auto_lock_due=?, last_event=? WHERE id=?',('Locked','',f'{now()} Auto-locked after configured delay',d.get('id')))
            log_door_event(d, method='Auto Lock', event_action='lock', command='auto_lock', decision='Locked', reason='Auto-locked after configured delay', actor_user={'name':'ECS Auto Lock','email':'SYSTEM'}, source='ECS Auto Lock', payload={'auto_lock_due':now()})
        if due: invalidate_runtime_caches()
    except Exception as e:
        print('auto-lock check failed', e)

def runtime_table_rows(table, rows):
    """Make UI status reflect live heartbeats: devices are Offline unless recently seen."""
    rows=[dict(r) for r in (rows or [])]
    if table=='servers':
        agents={}
        try:
            for a in q('SELECT agent_id,status,last_seen,cpu,ram,disk FROM agent_hosts'):
                agents[str(a.get('agent_id',''))]=a
        except Exception: agents={}
        for r in rows:
            configured_live=int(r.get('live_enabled',1) if r.get('live_enabled') is not None else 1)
            aid=str(r.get('agent_id') or r.get('name') or '')
            agent=agents.get(aid) or agents.get(str(r.get('name') or ''))
            recent=False
            if configured_live:
                recent=is_recent(agent.get('last_seen'),SERVER_HEARTBEAT_TIMEOUT) if agent else (bool(r.get('agent_id')) and is_recent(r.get('last_check'),SERVER_HEARTBEAT_TIMEOUT))
            r['heartbeat_active']=1 if recent else 0
            r['runtime_status']='Online' if recent else 'Offline'
            r['last_seen']=agent.get('last_seen') if agent else (r.get('last_seen') or r.get('last_check') or '')
            if recent:
                r['status']='Online'
                if str(r.get('power_state','')).lower() in ('offline','unknown',''):
                    r['power_state']='Running'
            else:
                r['status']='Offline'
                r['power_state']='Offline'
                r['cpu']=0; r['ram']=0; r['disk']=0; r['latency_ms']=0
        return rows
    if table=='cctv_cameras':
        for r in rows:
            disabled=str(r.get('status','')).lower() in ('disabled','maintenance')
            recent=(not disabled) and is_recent(r.get('last_seen'),CCTV_HEARTBEAT_TIMEOUT)
            r['heartbeat_active']=1 if recent else 0
            r['runtime_status']='Online' if recent else ('Disabled' if disabled else 'Offline')
            r['status']=r['runtime_status']
            if not recent and not disabled:
                r['recording']='Offline'
                r['motion_status']='Unknown'
        return rows
    if table=='doors':
        for r in rows:
            disabled=str(r.get('status','')).lower() in ('disabled','maintenance')
            recent=(not disabled) and is_recent(r.get('last_seen'),DOOR_HEARTBEAT_TIMEOUT)
            r['heartbeat_active']=1 if recent else 0
            r['runtime_status']='Online' if recent else ('Disabled' if disabled else 'Offline')
            r['status']=r['runtime_status']
            if r.get('auto_lock_enabled') is None: r['auto_lock_enabled']=1
            if not r.get('auto_lock_seconds'): r['auto_lock_seconds']=5
        return rows
    if table=='agent_hosts':
        # v18.42: Monitoring Agents are live-heartbeat based.
        # Old saved agent rows must not continue to look Online or report old CPU/RAM/Disk.
        # A row is considered live only when last_seen is within DPN_AGENT_HEARTBEAT_TIMEOUT.
        for r in rows:
            age=seconds_since(r.get('last_seen'))
            recent=age <= int(AGENT_HEARTBEAT_TIMEOUT or SERVER_HEARTBEAT_TIMEOUT)
            r['heartbeat_active']=1 if recent else 0
            r['live_state']='Live' if recent else 'Stale / Offline'
            try: r['last_seen_age_seconds']=int(age if age < 10**8 else -1)
            except Exception: r['last_seen_age_seconds']=-1
            original_status=str(r.get('status') or '').strip()
            if recent:
                # If the agent is actively reporting, show Online unless it explicitly reports a problem.
                if original_status.lower() in ('error','warning','degraded','maintenance'):
                    r['status']=original_status
                else:
                    r['status']='Online'
            else:
                r['status']='Offline'
                r['cpu']=0; r['ram']=0; r['disk']=0
                # Keep identifying info and last_seen, but do not present stale service/uptime as current.
                r['uptime']=''
                r['services']='{}'
        return rows
    if table=='watchtower_nodes':
        for r in rows:
            recent=is_recent(r.get('last_seen'),WATCHTOWER_HEARTBEAT_TIMEOUT)
            r['heartbeat_active']=1 if recent else 0
            r['status']='Online' if recent else 'Offline'
        return rows
    return rows

def get_live_snapshot_for_api(user=None):
    apply_due_door_autolocks()
    if user:
        servers=filtered_rows(user,'servers'); doors=filtered_rows(user,'doors'); cams=filtered_rows(user,'cctv_cameras'); alerts=filtered_rows(user,'alerts') if can_access(user,'alerts','view') else []
        agents=filtered_rows(user,'agent_hosts') if can_access(user,'agent_hosts','view') else []
    else:
        servers=runtime_table_rows('servers', encrypt_sensitive_rows('servers', q('SELECT * FROM servers ORDER BY id DESC')))
        doors=runtime_table_rows('doors', q('SELECT * FROM doors ORDER BY id DESC'))
        cams=runtime_table_rows('cctv_cameras', encrypt_sensitive_rows('cctv_cameras', q('SELECT * FROM cctv_cameras ORDER BY id DESC')))
        alerts=encrypt_sensitive_rows('alerts', q('SELECT * FROM alerts ORDER BY id DESC LIMIT 200'))
        agents=runtime_table_rows('agent_hosts', q('SELECT * FROM agent_hosts ORDER BY last_seen DESC LIMIT 200'))
    open_alerts=[a for a in alerts if str(a.get('status','Open')).lower()!='closed']
    return {
        'time':now(),
        'servers':servers,
        'doors':doors,
        'cctv_cameras':cams,
        'alerts':open_alerts,
        'agents':agents,
        'kpis':{
            'servers':len(servers),'servers_online':len([x for x in servers if x.get('heartbeat_active')]),
            'doors':len(doors),'doors_online':len([x for x in doors if x.get('heartbeat_active')]),
            'cctv':len(cams),'cctv_online':len([x for x in cams if x.get('heartbeat_active')]),
            'agents':len(agents),'agents_online':len([x for x in agents if is_recent(x.get('last_seen'),SERVER_HEARTBEAT_TIMEOUT)]),
            'open_alerts':len(open_alerts)
        }
    }
# ---- END DPN v18.36 live device runtime helpers ----


# ---- DPN v18.22 ALERT/SERVER DEDUP HELPERS ----
def dedupe_servers_for_dashboard(servers):
    seen=set(); out=[]
    for s in servers or []:
        key=str(s.get('agent_id') or s.get('name') or s.get('host') or s.get('id') or '').strip().lower()
        if not key:
            key=str(s.get('id') or len(out))
        if key in seen:
            continue
        seen.add(key); out.append(s)
    return out

def dedupe_alerts_for_dashboard(alerts):
    # v18.23: Command Center shows one active alert per affected source/server.
    import re
    seen=set(); out=[]
    for a in alerts or []:
        if str(a.get('status','Open')).lower()=='closed':
            continue
        src=str(a.get('source') or '').strip().lower()
        combined=' '.join([src, str(a.get('title') or '').lower(), str(a.get('message') or '').lower()])
        m=re.search(r'dpn[-\s]?\d{3,}|server\s*\d+|agent\s*[^\s|:]+', combined, re.I)
        key=(m.group(0) if m else src or combined or str(a.get('id') or '')).replace(' ','-').lower()
        if key in seen:
            continue
        seen.add(key); out.append(a)
    return out

def cleanup_duplicate_active_alerts():
    try:
        execq("""UPDATE alerts SET status='Closed', attention_cleared=1, message=COALESCE(message,'') || ' | Auto-closed duplicate by v18.22.'
                 WHERE id IN (
                   SELECT old.id FROM alerts old
                   JOIN alerts newer ON COALESCE(LOWER(old.source),'')=COALESCE(LOWER(newer.source),'')
                    AND COALESCE(LOWER(old.title),'')=COALESCE(LOWER(newer.title),'')
                    AND COALESCE(LOWER(old.severity),'')=COALESCE(LOWER(newer.severity),'')
                    AND newer.id > old.id
                   WHERE old.status != 'Closed' AND newer.status != 'Closed'
                 )""")
    except Exception as e:
        print('v18.22 duplicate active alert cleanup failed', e)
# ---- END DPN v18.22 ALERT/SERVER DEDUP HELPERS ----

def _load_master_key():
    """Load or create the v18 master key. Store this key offline; losing it loses encrypted data."""
    env_key=os.environ.get('DPN_MASTER_KEY','').strip()
    if env_key:
        return env_key.encode('utf-8')
    if os.path.exists(MASTER_KEY_FILE):
        return open(MASTER_KEY_FILE,'rb').read().strip()
    key=('DPN-ECS-V18-' + secrets.token_urlsafe(64)).encode('utf-8')
    with open(MASTER_KEY_FILE,'wb') as f:
        f.write(key)
    try:
        os.chmod(MASTER_KEY_FILE,0o600)
    except Exception:
        pass
    return key

MASTER_KEY=_load_master_key()

def _b64e(b): return base64.urlsafe_b64encode(b).decode('ascii')
def _b64d(s): return base64.urlsafe_b64decode(str(s).encode('ascii'))

def _hkdf(label, salt=b'', length=32):
    """Small HKDF-SHA256 implementation using only Python stdlib."""
    if isinstance(label,str): label=label.encode('utf-8')
    prk=hashlib.pbkdf2_hmac('sha256', MASTER_KEY, salt or b'DPN-ECS-V18-HKDF', 1, dklen=32)
    out=b''; block=b''; counter=1
    while len(out)<length:
        block=hashlib.pbkdf2_hmac('sha256', prk, block+label+bytes([counter]), 1, dklen=32)
        out += block; counter += 1
    return out[:length]

def _derive_key(purpose, salt=b''):
    return hashlib.pbkdf2_hmac('sha256', MASTER_KEY, ('DPN-ECS-V18-'+purpose).encode()+salt, 310000, dklen=32)

def _keystream(key, nonce, length):
    out=b''; counter=0
    while len(out)<length:
        out += hashlib.pbkdf2_hmac('sha256', key, nonce + counter.to_bytes(8,'big'), 1, dklen=64)
        counter += 1
    return out[:length]

def encrypt_text(value, purpose='field'):
    """V18 authenticated envelope encryption for application data.

    Format: DPNENCv2:<base64 JSON envelope>
    - per-record salt + nonce
    - purpose-separated derived keys
    - HMAC authentication tag
    - backwards compatible with DPNENCv1
    Search/index fields remain plaintext so the app can still route, filter, and log safely.
    """
    if value is None: return ''
    value=str(value)
    if not value or value.startswith('DPNENCv1:') or value.startswith('DPNENCv2:'):
        return value
    raw=value.encode('utf-8')
    salt=secrets.token_bytes(16)
    nonce=secrets.token_bytes(24)
    enc_key=_derive_key('enc:'+purpose, salt)
    mac_key=_derive_key('mac:'+purpose, salt)
    stream=_keystream(enc_key, nonce, len(raw))
    cipher=bytes(a^b for a,b in zip(raw,stream))
    aad=('DPN-ECS|v18|'+purpose).encode('utf-8')
    tag=hashlib.pbkdf2_hmac('sha256', mac_key, aad+salt+nonce+cipher, 1, dklen=32)
    envelope={'v':2,'alg':'DPN-AEAD-HMAC-SHA256-STREAM','kid':'local-master','purpose':purpose,'salt':_b64e(salt),'nonce':_b64e(nonce),'tag':_b64e(tag),'ct':_b64e(cipher)}
    return 'DPNENCv2:' + _b64e(json.dumps(envelope,separators=(',',':')).encode('utf-8'))

def _decrypt_v1(value):
    blob=base64.urlsafe_b64decode(value.split(':',1)[1].encode('ascii'))
    nonce,tag,cipher=blob[:16],blob[16:48],blob[48:]
    enc_key=hashlib.pbkdf2_hmac('sha256', MASTER_KEY, b'DPN-ECS-field-encryption', 120000, dklen=32)
    mac_key=hashlib.pbkdf2_hmac('sha256', MASTER_KEY, b'DPN-ECS-field-authentication', 120000, dklen=32)
    good=hashlib.pbkdf2_hmac('sha256', mac_key, nonce+cipher, 1, dklen=32)
    if not secrets.compare_digest(tag,good):
        return '[ENCRYPTED DATA AUTHENTICATION FAILED]'
    stream=_keystream(enc_key, nonce, len(cipher))
    raw=bytes(a^b for a,b in zip(cipher,stream))
    return raw.decode('utf-8', errors='replace')

def decrypt_text(value):
    if value is None: return ''
    value=str(value)
    if value.startswith('DPNENCv2:'):
        try:
            envelope=json.loads(_b64d(value.split(':',1)[1]).decode('utf-8'))
            purpose=envelope.get('purpose','field')
            salt=_b64d(envelope['salt']); nonce=_b64d(envelope['nonce']); tag=_b64d(envelope['tag']); cipher=_b64d(envelope['ct'])
            enc_key=_derive_key('enc:'+purpose, salt)
            mac_key=_derive_key('mac:'+purpose, salt)
            aad=('DPN-ECS|v18|'+purpose).encode('utf-8')
            good=hashlib.pbkdf2_hmac('sha256', mac_key, aad+salt+nonce+cipher, 1, dklen=32)
            if not secrets.compare_digest(tag,good):
                return '[ENCRYPTED DATA AUTHENTICATION FAILED]'
            stream=_keystream(enc_key, nonce, len(cipher))
            raw=bytes(a^b for a,b in zip(cipher,stream))
            return raw.decode('utf-8', errors='replace')
        except Exception:
            return '[ENCRYPTED DATA UNREADABLE]'
    if value.startswith('DPNENCv1:'):
        try: return _decrypt_v1(value)
        except Exception: return '[ENCRYPTED DATA UNREADABLE]'
    return value

def encrypt_sensitive_row(table, row):
    """Decrypt outgoing fields that are stored encrypted so UI stays normal."""
    if not row: return row
    row=dict(row)
    for col in ENCRYPTED_COLUMNS.get(table,[]):
        if col in row and row[col]: row[col]=decrypt_text(row[col])
    return row

def encrypt_sensitive_rows(table, rows):
    return [encrypt_sensitive_row(table,r) for r in (rows or [])]

def encrypt_email_row(row):
    return encrypt_sensitive_row('emails', row)

def encrypt_email_rows(rows):
    return encrypt_sensitive_rows('emails', rows)

ENCRYPTED_COLUMNS={
    'emails':['body'],
    'email_attachments':['data_base64'],
    'company_documents':['data_base64','description','tags'],
    'alerts':['message'],
    'audit_logs':['details'],
    'inventory':['notes','serial'],
    'integrations':['api_key','notes'],
    'webhook_events':['payload'],
    'agent_commands':['result'],
    'cctv_cameras':['stream_url','notes','api_key','heartbeat_key'],
    'cctv_events':['message','clip_url','data_base64'],
    'company_document_folders':['path'],
    'servers':['api_key','notes'],
    'doors':['api_key','heartbeat_key'],
}

def encrypt_existing_sensitive_data():
    """One-time/ongoing migration: encrypt sensitive plaintext fields while preserving indexes and routing fields."""
    conn=db(); c=conn.cursor(); changed=0
    for table, cols in ENCRYPTED_COLUMNS.items():
        try:
            table_cols=[r[1] for r in c.execute(f'PRAGMA table_info({table})').fetchall()]
            if 'id' not in table_cols: continue
            for col in cols:
                if col not in table_cols: continue
                for rid,val in c.execute(f'SELECT id,{col} FROM {table} WHERE {col} IS NOT NULL AND {col}!=""').fetchall():
                    val=str(val)
                    if not val.startswith('DPNENCv'):
                        c.execute(f'UPDATE {table} SET {col}=? WHERE id=?',(encrypt_text(val, table+'.'+col), rid)); changed+=1
        except Exception:
            pass
    c.execute('CREATE TABLE IF NOT EXISTS db_meta(key TEXT PRIMARY KEY, value TEXT)')
    c.execute('INSERT OR REPLACE INTO db_meta(key,value) VALUES(?,?)',('encryption_version','18.0'))
    c.execute('INSERT OR REPLACE INTO db_meta(key,value) VALUES(?,?)',('encryption_scope','Application-layer encryption for sensitive fields, documents, attachments, backups, API secrets, command results, CCTV stream URLs, and audit details. Search/routing metadata remains plaintext for functionality.'))
    # v18.18 default CCTV seed
    if not c.execute('SELECT id FROM cctv_cameras LIMIT 1').fetchone():
        for cam in [('CAM-001 Front Entrance','Main Entrance','','1','Offline','Disabled','Unknown','Red','Front door overview','Startup camera online'),('CAM-002 Server Room','Server Room','','2','Offline','Disabled','Unknown','Purple','Server room interior','Startup camera online'),('CAM-003 Office Hall','Office Hallway','','3','Offline','Disabled','Unknown','Yellow','Office hallway','Startup camera online'),('CAM-004 Parking Lot','Exterior Parking','','4','Offline','Disabled','Unknown','Red','Parking lot overview','Startup camera online')]:
            c.execute('INSERT INTO cctv_cameras(name,location,stream_url,nvr_channel,status,recording,motion_status,clearance_required,notes,last_event) VALUES(?,?,?,?,?,?,?,?,?,?)', cam)
    conn.commit(); conn.close(); return changed

def hash_pw(p):
    salt=secrets.token_hex(16)
    digest=hashlib.pbkdf2_hmac('sha256', str(p).encode(), salt.encode(), 210000, dklen=32).hex()
    return f'pbkdf2_sha256$210000${salt}${digest}'

def verify_pw(stored, provided):
    stored=str(stored or '')
    if stored.startswith('pbkdf2_sha256$'):
        try:
            _,iters,salt,digest=stored.split('$',3)
            check=hashlib.pbkdf2_hmac('sha256', str(provided).encode(), salt.encode(), int(iters), dklen=32).hex()
            return secrets.compare_digest(check,digest)
        except Exception:
            return False
    # Legacy v15 compatibility: upgrade happens at next password change.
    return secrets.compare_digest(stored, hashlib.sha256(str(provided).encode()).hexdigest())

def make_token(): return secrets.token_urlsafe(32)

def init_db():
    conn=db(); c=conn.cursor()
    c.executescript('''
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT, role TEXT, clearance TEXT, email TEXT, extension TEXT, rfid TEXT, password_hash TEXT, status TEXT, is_ceo INTEGER DEFAULT 0, token TEXT);
    CREATE TABLE IF NOT EXISTS servers(id INTEGER PRIMARY KEY, name TEXT UNIQUE, host TEXT, port INTEGER DEFAULT 80, role TEXT, status TEXT, cpu REAL DEFAULT 0, ram REAL DEFAULT 0, latency_ms REAL DEFAULT 0, last_check TEXT);
    CREATE TABLE IF NOT EXISTS doors(id INTEGER PRIMARY KEY, name TEXT, controller_url TEXT, clearance_required TEXT, state TEXT, status TEXT, last_event TEXT);
    CREATE TABLE IF NOT EXISTS rfid_cards(id INTEGER PRIMARY KEY, card_uid TEXT UNIQUE, assigned_user_id INTEGER, clearance TEXT, status TEXT, issued TEXT);
    CREATE TABLE IF NOT EXISTS inventory(id INTEGER PRIMARY KEY, asset_tag TEXT UNIQUE, name TEXT, category TEXT, serial TEXT, assigned_to TEXT, location TEXT, status TEXT, notes TEXT);
    CREATE TABLE IF NOT EXISTS emails(id INTEGER PRIMARY KEY, sender TEXT, recipient TEXT, subject TEXT, body TEXT, status TEXT, created TEXT);
    CREATE TABLE IF NOT EXISTS email_attachments(id INTEGER PRIMARY KEY, email_id INTEGER, filename TEXT, mime_type TEXT, size_bytes INTEGER, data_base64 TEXT, created TEXT);
    CREATE TABLE IF NOT EXISTS alerts(id INTEGER PRIMARY KEY, source TEXT, severity TEXT, title TEXT, message TEXT, status TEXT, created TEXT);
    CREATE TABLE IF NOT EXISTS audit_logs(id INTEGER PRIMARY KEY, actor TEXT, action TEXT, details TEXT, created TEXT);
    CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE IF NOT EXISTS security_events(id INTEGER PRIMARY KEY, event TEXT, details TEXT, created TEXT);
    CREATE TABLE IF NOT EXISTS agent_hosts(id INTEGER PRIMARY KEY, agent_id TEXT UNIQUE, hostname TEXT, ip TEXT, os TEXT, version TEXT, status TEXT, cpu REAL DEFAULT 0, ram REAL DEFAULT 0, disk REAL DEFAULT 0, uptime TEXT, services TEXT, last_seen TEXT);
    CREATE TABLE IF NOT EXISTS integrations(id INTEGER PRIMARY KEY, name TEXT, type TEXT, endpoint TEXT, api_key TEXT, status TEXT, notes TEXT, created TEXT);
    CREATE TABLE IF NOT EXISTS webhook_events(id INTEGER PRIMARY KEY, source TEXT, event_type TEXT, payload TEXT, status TEXT, created TEXT);
    CREATE TABLE IF NOT EXISTS door_events(id INTEGER PRIMARY KEY, door_id INTEGER, card_uid TEXT, decision TEXT, reason TEXT, created TEXT);
    CREATE TABLE IF NOT EXISTS agent_commands(id INTEGER PRIMARY KEY, agent_id TEXT, server_id INTEGER, command TEXT, status TEXT, issued_by TEXT, result TEXT, created TEXT, completed TEXT);
    CREATE TABLE IF NOT EXISTS rfid_access(id INTEGER PRIMARY KEY, card_uid TEXT, door_id INTEGER, allow INTEGER DEFAULT 1, notes TEXT, created TEXT, UNIQUE(card_uid,door_id));
    CREATE TABLE IF NOT EXISTS webhook_rules(id INTEGER PRIMARY KEY, name TEXT, source TEXT, event_type TEXT, min_severity TEXT, action TEXT, enabled INTEGER DEFAULT 1, created TEXT);
    CREATE TABLE IF NOT EXISTS cctv_cameras(id INTEGER PRIMARY KEY, name TEXT, location TEXT, stream_url TEXT, nvr_channel TEXT, status TEXT, recording TEXT, motion_status TEXT, clearance_required TEXT DEFAULT 'Red', notes TEXT, last_event TEXT);
    CREATE TABLE IF NOT EXISTS cctv_events(id INTEGER PRIMARY KEY, camera_id INTEGER, event_type TEXT, severity TEXT, message TEXT, clip_url TEXT, status TEXT, created TEXT);
    CREATE TABLE IF NOT EXISTS watchtower_nodes(id INTEGER PRIMARY KEY, node_id TEXT UNIQUE, hostname TEXT, ip TEXT, version TEXT, status TEXT, last_seen TEXT, payload TEXT);
    ''')
    # v7 clearance columns are added safely so old v5 databases still work.
    def col(table, name, spec):
        existing=[r[1] for r in c.execute(f'PRAGMA table_info({table})').fetchall()]
        if name not in existing:
            c.execute(f'ALTER TABLE {table} ADD COLUMN {name} {spec}')
    col('servers','clearance_required',"TEXT DEFAULT 'Purple'")
    col('inventory','clearance_required',"TEXT DEFAULT 'Yellow'")
    col('emails','clearance_required',"TEXT DEFAULT 'Purple'")
    col('alerts','clearance_required',"TEXT DEFAULT 'Red'")
    col('audit_logs','clearance',"TEXT DEFAULT 'Purple'")
    col('audit_logs','actor_user_id',"INTEGER DEFAULT 0")
    col('audit_logs','actor_name',"TEXT DEFAULT ''")
    col('audit_logs','actor_email',"TEXT DEFAULT ''")
    col('audit_logs','actor_role',"TEXT DEFAULT ''")
    col('audit_logs','actor_clearance',"TEXT DEFAULT 'Purple'")
    col('audit_logs','actor_clearance_level',"INTEGER DEFAULT 4")
    col('audit_logs','entity_type',"TEXT DEFAULT ''")
    col('audit_logs','entity_id',"TEXT DEFAULT ''")
    col('audit_logs','event_type',"TEXT DEFAULT ''")
    # v14.12 audit log management fields: clear/archive without losing compliance history.
    col('audit_logs','audit_status',"TEXT DEFAULT 'OPEN'")
    col('audit_logs','reviewed_by',"TEXT DEFAULT ''")
    col('audit_logs','reviewed_at',"TEXT DEFAULT ''")
    col('audit_logs','archived_by',"TEXT DEFAULT ''")
    col('audit_logs','archived_at',"TEXT DEFAULT ''")
    col('audit_logs','deleted_by',"TEXT DEFAULT ''")
    col('audit_logs','deleted_at',"TEXT DEFAULT ''")
    col('users','permissions_json',"TEXT DEFAULT '{}'")
    # v18.36 traditional RFID/CCTV integrations + heartbeat truth
    for _name,_spec in [
        ('controller_type',"TEXT DEFAULT 'Generic RFID Controller'"),('protocol',"TEXT DEFAULT 'generic_http'"),('vendor',"TEXT DEFAULT ''"),('api_key',"TEXT DEFAULT ''"),('heartbeat_key',"TEXT DEFAULT ''"),('last_seen',"TEXT DEFAULT ''"),('auto_lock_enabled',"INTEGER DEFAULT 1"),('auto_lock_seconds',"INTEGER DEFAULT 5"),('auto_lock_due',"TEXT DEFAULT ''"),('last_command',"TEXT DEFAULT ''"),('control_mode',"TEXT DEFAULT 'local_state_plus_webhook'")]:
        col('doors',_name,_spec)
    for _name,_spec in [
        ('controller_type',"TEXT DEFAULT 'Generic NVR / IP Camera'"),('protocol',"TEXT DEFAULT 'generic_http_rtsp'"),('vendor',"TEXT DEFAULT ''"),('base_url',"TEXT DEFAULT ''"),('api_key',"TEXT DEFAULT ''"),('heartbeat_key',"TEXT DEFAULT ''"),('last_seen',"TEXT DEFAULT ''"),('last_command',"TEXT DEFAULT ''"),('recording_path',"TEXT DEFAULT ''"),('ptz_supported',"INTEGER DEFAULT 0"),('download_enabled',"INTEGER DEFAULT 1")]:
        col('cctv_cameras',_name,_spec)
    col('cctv_events','download_token',"TEXT DEFAULT ''")
    col('cctv_events','file_name',"TEXT DEFAULT ''")
    col('cctv_events','data_base64',"TEXT DEFAULT ''")
    # v18.41 richer event-feed columns for Door Events and Webhook Events sections.
    for _name,_spec in [
        ('door_name',"TEXT DEFAULT ''"),('actor_name',"TEXT DEFAULT ''"),('actor_email',"TEXT DEFAULT ''"),('method',"TEXT DEFAULT ''"),('event_action',"TEXT DEFAULT ''"),('command',"TEXT DEFAULT ''"),('source',"TEXT DEFAULT ''"),('status',"TEXT DEFAULT ''"),('details',"TEXT DEFAULT ''")]:
        col('door_events',_name,_spec)
    for _name,_spec in [
        ('severity',"TEXT DEFAULT ''"),('title',"TEXT DEFAULT ''"),('message',"TEXT DEFAULT ''"),('integration_id',"INTEGER DEFAULT 0"),('integration_name',"TEXT DEFAULT ''"),('endpoint',"TEXT DEFAULT ''"),('actor',"TEXT DEFAULT ''"),('details',"TEXT DEFAULT ''")]:
        col('webhook_events',_name,_spec)
    # v18.13 login security / lockout controls
    col('users','login_failed_count',"INTEGER DEFAULT 0")
    col('users','locked_until',"TEXT DEFAULT ''")
    col('users','last_login',"TEXT DEFAULT ''")
    col('users','last_failed_login',"TEXT DEFAULT ''")
    col('servers','agent_id',"TEXT DEFAULT ''")
    col('servers','power_state',"TEXT DEFAULT 'Running'")
    col('servers','notes',"TEXT DEFAULT ''")
    col('inventory','quantity',"INTEGER DEFAULT 1")
    col('inventory','purchase_date',"TEXT DEFAULT ''")
    col('inventory','warranty_date',"TEXT DEFAULT ''")
    col('inventory','vendor',"TEXT DEFAULT ''")
    # v14.9 advanced inventory sections/sorting fields
    col('inventory','section',"TEXT DEFAULT 'General'")
    col('inventory','asset_type',"TEXT DEFAULT 'Equipment'")
    col('inventory','condition_state',"TEXT DEFAULT 'Good'")
    col('inventory','criticality',"TEXT DEFAULT 'Standard'")
    col('inventory','cost',"TEXT DEFAULT ''")
    col('inventory','reorder_level',"INTEGER DEFAULT 0")
    col('inventory','last_audit',"TEXT DEFAULT ''")
    col('emails','folder',"TEXT DEFAULT 'Sent'")
    col('emails','is_read',"INTEGER DEFAULT 0")
    col('emails','priority',"TEXT DEFAULT 'Normal'")
    col('emails','thread_id',"TEXT DEFAULT ''")
    col('emails','reply_to_id',"INTEGER DEFAULT 0")
    col('emails','forwarded_from_id',"INTEGER DEFAULT 0")
    col('emails','encrypted',"INTEGER DEFAULT 0")
    col('email_attachments','encrypted',"INTEGER DEFAULT 0")
    col('servers','monitor_protocol',"TEXT DEFAULT 'agent'")
    col('servers','monitor_endpoint',"TEXT DEFAULT ''")
    col('servers','api_key',"TEXT DEFAULT ''")
    col('servers','check_interval',"INTEGER DEFAULT 30")
    col('servers','cpu_warn',"INTEGER DEFAULT 85")
    col('servers','ram_warn',"INTEGER DEFAULT 85")
    col('servers','disk_warn',"INTEGER DEFAULT 90")
    col('servers','disk',"REAL DEFAULT 0")
    col('servers','live_enabled',"INTEGER DEFAULT 1")
    col('servers','system_type',"TEXT DEFAULT 'Server'")
    col('servers','hostname',"TEXT DEFAULT ''")
    col('servers','mac_address',"TEXT DEFAULT ''")
    col('servers','operating_system',"TEXT DEFAULT ''")
    col('servers','location',"TEXT DEFAULT 'Server Room'")
    col('servers','owner',"TEXT DEFAULT 'DPN Technology'")
    col('servers','parent_device',"TEXT DEFAULT ''")
    # v14.11 section alert clearing / acknowledgement flags
    for _tbl in ['servers','doors','rfid_cards','inventory','alerts','agent_hosts','integrations','webhook_events','door_events','cctv_cameras','cctv_events','users']:
        try:
            col(_tbl,'attention_cleared',"INTEGER DEFAULT 0")
        except Exception:
            pass
    c.execute('CREATE TABLE IF NOT EXISTS section_clears(id INTEGER PRIMARY KEY, user_email TEXT, section_key TEXT, cleared_at TEXT, cleared_count INTEGER DEFAULT 0)')
    c.execute('''CREATE TABLE IF NOT EXISTS company_documents(
        id INTEGER PRIMARY KEY,
        title TEXT,
        category TEXT,
        filename TEXT,
        mime_type TEXT,
        size_bytes INTEGER DEFAULT 0,
        clearance_required TEXT DEFAULT 'Green',
        description TEXT,
        version TEXT DEFAULT '1.0',
        uploaded_by TEXT,
        uploaded_at TEXT,
        data_base64 TEXT,
        encrypted INTEGER DEFAULT 1,
        status TEXT DEFAULT 'Active'
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS company_document_folders(
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        parent_id INTEGER DEFAULT 0,
        path TEXT DEFAULT '',
        clearance_required TEXT DEFAULT 'Green',
        created_by TEXT,
        created_at TEXT,
        status TEXT DEFAULT 'Active'
    )''')
    # v17.4 nested encrypted document library fields
    col('company_documents','folder_id','INTEGER DEFAULT 0')
    col('company_documents','path','TEXT DEFAULT ""')
    col('company_documents','storage_name','TEXT DEFAULT ""')
    col('company_documents','tags','TEXT DEFAULT ""')
    c.execute('CREATE INDEX IF NOT EXISTS idx_doc_folders_parent ON company_document_folders(parent_id,status,clearance_required)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_company_documents_folder ON company_documents(folder_id,status,clearance_required)')
    # v18.1 performance indexes for real-time dashboards, badges, inboxes, and event feeds
    c.execute('CREATE INDEX IF NOT EXISTS idx_servers_status_live ON servers(status,power_state,attention_cleared,clearance_required,last_check)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_alerts_open ON alerts(status,attention_cleared,created,clearance_required)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_emails_inbox_user ON emails(folder,recipient,is_read,id)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_emails_sent_user ON emails(folder,sender,id)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_agent_hosts_status ON agent_hosts(status,last_seen)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_doors_status ON doors(state,status,attention_cleared)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_inventory_attention ON inventory(status,attention_cleared,quantity,reorder_level)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_cctv_events_status ON cctv_events(status,attention_cleared,created)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_door_events_attention ON door_events(decision,attention_cleared,created)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_webhook_events_status ON webhook_events(status,attention_cleared,created)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_door_events_feed ON door_events(created,door_id,method,event_action)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_webhook_events_feed ON webhook_events(created,source,event_type,integration_id)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_audit_logs_status ON audit_logs(audit_status,id)')
    try: c.execute('PRAGMA optimize')
    except Exception: pass
    # v18.21: close legacy false generic agent resource warnings at startup.
    try:
        c.execute('UPDATE alerts SET status="Closed", attention_cleared=1, message=COALESCE(message,"") || " | Auto-closed by v18.21 startup cleanup." WHERE status != "Closed" AND title IN ("Agent Resource Warning","Agent Resource Alert")')
    except Exception:
        pass
    if not c.execute('SELECT id FROM users WHERE is_ceo=1').fetchone():
        c.execute('INSERT INTO users(name,role,clearance,email,extension,rfid,password_hash,status,is_ceo,token) VALUES(?,?,?,?,?,?,?,?,?,?)',
            ('Aaron Sherk (Diesel)','Chief Executive Officer','Purple','ceo@dpntechnology.com','0118','DPN-RFID-CEO-0118',hash_pw(CEO_BOOT_CODE),'Active',1,make_token()))
    # v13 correction: CEO is always Purple clearance, stored separately from role.
    c.execute("UPDATE users SET clearance='Purple', role='Chief Executive Officer' WHERE is_ceo=1 OR lower(email)='ceo@dpntechnology.com'")
    if not c.execute('SELECT id FROM users WHERE email=?',('coo@dpntechnology.com',)).fetchone():
        c.execute('INSERT INTO users(name,role,clearance,email,extension,rfid,password_hash,status,is_ceo) VALUES(?,?,?,?,?,?,?,?,?)',
            ('Brian Brosius (bbrosius)','Chief Operations Officer','Red','coo@dpntechnology.com','0117','DPN-RFID-COO-0117',hash_pw('changeme'),'Active',0))
    for s in [('DPN-GW01','192.168.1.1',80,'Internet Gateway','Online','Purple','Gateway'),('DPN-RTR01','192.168.1.2',80,'Core Router','Online','Purple','Router'),('DPN-FW01','192.168.1.3',443,'Security Firewall','Online','Red','Firewall'),('DPN-117','127.0.0.1',80,'Application Server','Needs Components','Purple','Server'),('DPN-118','127.0.0.1',80,'Database Server','Online','Purple','Server'),('DPN-119','127.0.0.1',30120,'FiveM Server','Preparing Config','Purple','Server'),('DPN-120','127.0.0.1',80,'Backup Server','W.I.P.','Red','Server'),('DPN-201','127.0.0.1',80,'Virtualization Host','W.I.P.','Red','Server'),('DPN-301','127.0.0.1',80,'Storage Server','W.I.P.','Purple','Server')]:
        c.execute('INSERT OR IGNORE INTO servers(name,host,port,role,status,last_check,clearance_required,system_type) VALUES(?,?,?,?,?,?,?,?)',(*s[:5],now(),s[5],s[6]))
    # Backfill existing DPN assets with system types for upgraded installs.
    for name,typ in [('DPN-GW01','Gateway'),('DPN-RTR01','Router'),('DPN-FW01','Firewall'),('DPN-117','Server'),('DPN-118','Server'),('DPN-119','Server'),('DPN-120','Server'),('DPN-201','Server'),('DPN-301','Server')]:
        c.execute('UPDATE servers SET system_type=? WHERE name=? AND (system_type IS NULL OR system_type="")',(typ,name))
    for d in [('Main Entrance','','Red','Secured','Offline'),('Server Room','','Purple','Locked','Offline'),('CEO Suite','','Purple','Locked','Offline'),('Warehouse','','Yellow','Secured','Offline')]:
        c.execute('INSERT OR IGNORE INTO doors(name,controller_url,clearance_required,state,status) VALUES(?,?,?,?,?)',d)
    for card in [('DPN-RFID-CEO-0118',1,'Purple','Active',now()),('DPN-RFID-COO-0117',2,'Red','Active',now())]:
        c.execute('INSERT OR IGNORE INTO rfid_cards(card_uid,assigned_user_id,clearance,status,issued) VALUES(?,?,?,?,?)',card)
    for item in [('RFID-CTRL-01','Main Entrance RFID Controller','Security','','Physical Security','Main Entrance','Operational',''),('NVR-01','Camera Recorder','Security','','CCTV','Server Room','Operational',''),('UPS-401','Critical Power UPS','Power','','CSOO','Server Room','Operational','')]:
        c.execute('INSERT OR IGNORE INTO inventory(asset_tag,name,category,serial,assigned_to,location,status,notes) VALUES(?,?,?,?,?,?,?,?)',item)

    for integ in [('Server Agent API','monitoring','/api/agent/heartbeat',AGENT_API_KEY,'Active','Install agents from agents/server_monitor_agent.py'),('RFID Controller API','rfid','/api/rfid/scan',AGENT_API_KEY,'Active','Door controllers post card scans here'),('Webhook Receiver','webhook','/api/webhook/{source}',AGENT_API_KEY,'Active','Generic alerts from cameras, UPS, backups, scripts'),('DPN WatchTower Bridge','watchtower','/api/watchtower/data',AGENT_API_KEY,'Active','DPN WatchTower posts live servers, CCTV, RFID doors, alerts, and node heartbeats to ECS. ECS live snapshot is available at /api/ecs/live.')]:
        c.execute('INSERT OR IGNORE INTO integrations(name,type,endpoint,api_key,status,notes,created) VALUES(?,?,?,?,?,?,?)',(*integ,now()))
    c.execute('INSERT OR IGNORE INTO webhook_rules(id,name,source,event_type,min_severity,action,enabled,created) VALUES(?,?,?,?,?,?,?,?)',(1,'Critical Alert to CEO Command','*','*','Critical','create_alert',1,now()))

    for cam in [('CAM-001 Main Entrance','Main Entrance','rtsp://camera-main/stream1','1','Offline','Disabled','Unknown','Red','Primary entrance overview'),('CAM-002 Server Room','Server Room','rtsp://camera-server/stream1','2','Offline','Disabled','Unknown','Purple','Critical infrastructure camera'),('CAM-003 Warehouse','Warehouse','rtsp://camera-warehouse/stream1','3','Offline','Disabled','Unknown','Yellow','Inventory and delivery area')]:
        c.execute('INSERT OR IGNORE INTO cctv_cameras(name,location,stream_url,nvr_channel,status,recording,motion_status,clearance_required,notes,last_event) VALUES(?,?,?,?,?,?,?,?,?,?)',(*cam,now()))
    # v14.1 repair: prevent duplicate seed records after repeated starts.
    c.execute('DELETE FROM doors WHERE id NOT IN (SELECT MIN(id) FROM doors GROUP BY name)')
    c.execute('DELETE FROM cctv_cameras WHERE id NOT IN (SELECT MIN(id) FROM cctv_cameras GROUP BY name)')
    c.execute('DELETE FROM integrations WHERE id NOT IN (SELECT MIN(id) FROM integrations GROUP BY name,type)')
    c.execute('CREATE UNIQUE INDEX IF NOT EXISTS idx_doors_name ON doors(name)')
    c.execute('CREATE UNIQUE INDEX IF NOT EXISTS idx_cctv_name ON cctv_cameras(name)')
    c.execute('CREATE UNIQUE INDEX IF NOT EXISTS idx_integrations_name_type ON integrations(name,type)')
    c.execute('CREATE TABLE IF NOT EXISTS db_meta(key TEXT PRIMARY KEY, value TEXT)')
    c.execute('INSERT OR REPLACE INTO db_meta(key,value) VALUES(?,?)',('schema_version','18.0'))
    c.execute('INSERT OR REPLACE INTO db_meta(key,value) VALUES(?,?)',('encryption','v18 advanced application-layer envelope encryption enabled'))
    c.execute('INSERT INTO security_events(event,details,created) SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM security_events WHERE event=?)',('ENCRYPTION_READY','V18 encryption initialized: encrypted documents, attachments, email bodies, sensitive fields, backups, API secrets, command results, audit details, and PBKDF2 password hashing.',now(),'ENCRYPTION_READY'))
    # v15 production SQL indexes for 24/7 operation
    for stmt in [
        'CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)',
        'CREATE INDEX IF NOT EXISTS idx_users_token ON users(token)',
        'CREATE INDEX IF NOT EXISTS idx_servers_status ON servers(status)',
        'CREATE INDEX IF NOT EXISTS idx_servers_agent ON servers(agent_id)',
        'CREATE INDEX IF NOT EXISTS idx_doors_status ON doors(status,state)',
        'CREATE INDEX IF NOT EXISTS idx_inventory_section ON inventory(section,category,status)',
        'CREATE INDEX IF NOT EXISTS idx_emails_folder_read ON emails(folder,is_read,recipient,sender)',
        'CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status,severity)',
        'CREATE INDEX IF NOT EXISTS idx_audit_status ON audit_logs(audit_status,created)',
        'CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type,entity_id)',
        'CREATE INDEX IF NOT EXISTS idx_cctv_status ON cctv_cameras(status,recording)',
        'CREATE INDEX IF NOT EXISTS idx_webhook_status ON webhook_events(status,created)',
        'CREATE INDEX IF NOT EXISTS idx_agent_commands ON agent_commands(agent_id,status)',
        'CREATE INDEX IF NOT EXISTS idx_company_documents_clearance ON company_documents(clearance_required,category,status)'
    ]:
        c.execute(stmt)

    # v18.11 extra hot-path indexes for dashboard speed.
    for stmt in [
        'CREATE INDEX IF NOT EXISTS idx_servers_clearance_id ON servers(clearance_required,id)',
        'CREATE INDEX IF NOT EXISTS idx_servers_agent_name ON servers(agent_id,name)',
        'CREATE INDEX IF NOT EXISTS idx_agent_hosts_seen ON agent_hosts(last_seen,status)',
        'CREATE INDEX IF NOT EXISTS idx_alerts_created_status ON alerts(created,status,clearance_required)',
        'CREATE INDEX IF NOT EXISTS idx_emails_inbox_read ON emails(folder,is_read,recipient)',
        'CREATE INDEX IF NOT EXISTS idx_cctv_cameras_clearance ON cctv_cameras(clearance_required,status,recording)',
        'CREATE INDEX IF NOT EXISTS idx_doors_clearance ON doors(clearance_required,status,state)',
        'CREATE INDEX IF NOT EXISTS idx_doors_last_seen ON doors(last_seen,status)',
        'CREATE INDEX IF NOT EXISTS idx_cctv_last_seen ON cctv_cameras(last_seen,status)',
        'CREATE INDEX IF NOT EXISTS idx_watchtower_seen ON watchtower_nodes(last_seen,status)'
    ]:
        try: c.execute(stmt)
        except Exception: pass
    try:
        c.execute('PRAGMA optimize')
    except Exception:
        pass
    conn.commit(); conn.close()

def audit(actor, action, details='', entity_type='', entity_id='', event_type=''):
    # v13: audit entries store role and clearance separately to prevent mismatches.
    actor_text=str(actor or 'SYSTEM')
    user=q('SELECT id,name,email,role,clearance,is_ceo FROM users WHERE email=? OR name=? OR rfid=?',(actor_text,actor_text,actor_text),one=True)
    if user:
        actor_user_id=user.get('id') or 0
        actor_name=user.get('name') or actor_text
        actor_email=user.get('email') or actor_text
        actor_role=user.get('role') or 'System'
        actor_clearance='Purple' if user.get('is_ceo') else (user.get('clearance') or 'Green')
    else:
        actor_user_id=0
        actor_name=actor_text
        actor_email=actor_text if '@' in actor_text else ''
        actor_role='System / Integration'
        actor_clearance='Purple' if actor_text.upper() in ('SYSTEM','AGENT','WEBHOOK') else 'Red'
    level=CLEARANCE_RANK.get(actor_clearance,1)
    event_type=event_type or action
    # Infer entity categories so filters work even when older call sites pass only action/details.
    au=action.upper()
    if not entity_type:
        if 'SERVER' in au or 'MONITOR' in au or 'AGENT' in au: entity_type='SERVER'
        elif 'DOOR' in au: entity_type='DOOR'
        elif 'RFID' in au: entity_type='RFID'
        elif 'CCTV' in au: entity_type='CCTV'
        elif 'EXECUTIVE_ORDER' in au or au.startswith('EO_'): entity_type='EXECUTIVE_ORDER'
        elif 'ERT' in au or 'LOCKDOWN' in au or 'CODE_PURPLE' in au: entity_type='ERT'
        elif 'EMAIL' in au: entity_type='EMAIL'
        elif 'INVENTORY' in au: entity_type='INVENTORY'
        elif 'USER' in au or 'PERMISSION' in au or 'REVOKE' in au: entity_type='USER'
    if not entity_id:
        entity_id=str(details or '')[:120]
    # keep legacy actor/clearance columns populated while adding normalized fields.
    execq('''INSERT INTO audit_logs(actor,action,details,created,clearance,actor_user_id,actor_name,actor_email,actor_role,actor_clearance,actor_clearance_level,entity_type,entity_id,event_type)
             VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)''',
          (actor_text,action,encrypt_text(details,'audit_logs.details'),now(),actor_clearance,actor_user_id,actor_name,actor_email,actor_role,actor_clearance,level,entity_type,str(entity_id or ''),event_type))

def tcp_check(host, port, timeout=1.5):
    start=time.time()
    try:
        with socket.create_connection((host, int(port)), timeout=timeout): return True, round((time.time()-start)*1000,2)
    except Exception: return False, 0


MODULE_MIN_CLEARANCE={'dashboard':'Green','servers':'Red','doors':'Red','rfid_cards':'Red','inventory':'Yellow','emails':'Yellow','users':'Purple','alerts':'Red','audit_logs':'Purple','agent_hosts':'Red','integrations':'Purple','webhook_events':'Red','agent_commands':'Purple','rfid_access':'Red','webhook_rules':'Purple','cctv_cameras':'Red','cctv_events':'Red','company_documents':'Green'}
SEV_RANK={'Low':1,'Medium':2,'High':3,'Critical':4,'Emergency':5}

def can_access(user, module, action='view'):
    if user.get('is_ceo'): return True
    need=MODULE_MIN_CLEARANCE.get(module,'Purple')
    if CLEARANCE_RANK.get(user.get('clearance','Green'),0) < CLEARANCE_RANK.get(need,4): return False
    try: perms=json.loads(user.get('permissions_json') or '{}')
    except Exception: perms={}
    if module in perms and action in perms[module]: return bool(perms[module][action])
    if action in ('delete','power','override','manage_users'): return False
    return True

def filtered_rows(user, table):
    apply_due_door_autolocks()
    rows=encrypt_sensitive_rows(table, q(f'SELECT * FROM {table} ORDER BY id DESC'))
    rows=runtime_table_rows(table, rows)
    if user.get('is_ceo'): return rows
    rank=CLEARANCE_RANK.get(user.get('clearance','Green'),1)
    out=[]
    for r in rows:
        req=r.get('clearance_required') or r.get('clearance') or 'Green'
        if CLEARANCE_RANK.get(req,1) <= rank: out.append(r)
    return out

class Handler(BaseHTTPRequestHandler):
    server_version='DPNControl/18.0'
    def log_message(self, fmt, *args): print('[DPN]', fmt%args)
    def send_json(self, data, code=200):
        body=json.dumps(data).encode(); self.send_response(code); self.send_header('Content-Type','application/json'); self.send_header('Access-Control-Allow-Origin','*'); self.send_header('Access-Control-Allow-Headers','Content-Type, Authorization'); self.send_header('Access-Control-Allow-Methods','GET, POST, DELETE, OPTIONS'); self.send_header('Content-Length',str(len(body))); self.end_headers(); self.wfile.write(body)
    def read_json(self):
        length=int(self.headers.get('Content-Length','0') or 0); raw=self.rfile.read(length).decode() if length else '{}'
        try: return json.loads(raw or '{}')
        except Exception: return {}
    def user(self, ceo=False):
        auth=self.headers.get('Authorization','')
        if not auth.lower().startswith('bearer '): raise PermissionError('Missing bearer token')
        token=auth.split(' ',1)[1]; u=q('SELECT * FROM users WHERE token=? AND status="Active"',(token,),one=True)
        if not u: raise PermissionError('Invalid token')
        if ceo and not u.get('is_ceo'): raise PermissionError('CEO control required')
        return u
    def do_OPTIONS(self): self.send_json({'ok':True})
    def do_GET(self):
        try: self.route_get()
        except PermissionError as e: self.send_json({'error':str(e)},401)
        except Exception as e: self.send_json({'error':str(e)},500)
    def do_POST(self):
        try: self.route_post()
        except PermissionError as e: self.send_json({'error':str(e)},403)
        except Exception as e: self.send_json({'error':str(e)},500)
    def do_DELETE(self):
        try: self.route_delete()
        except PermissionError as e: self.send_json({'error':str(e)},403)
        except Exception as e: self.send_json({'error':str(e)},500)
    def agent_ok(self):
        key=self.headers.get('X-DPN-Agent-Key','') or self.headers.get('Authorization','').replace('Bearer ','')
        if key!=AGENT_API_KEY: raise PermissionError('Invalid agent API key')

    def route_get(self):
        apply_due_door_autolocks()
        path=urlparse(self.path).path
        if path in ('/', '/index.html', '/control.html'):
            return self.serve_file(os.path.join(FRONTEND,'control.html'))
        # v18.28 frontend serving repair:
        # Earlier builds only allowed a short hardcoded list of JS/CSS files.
        # That caused later navigation patch scripts such as /dpn_v18_27_absolute_nav_fix.js
        # to return 404, so the browser never loaded the actual navigation fix.
        # Serve any real frontend asset safely, while keeping /api/* reserved for API routes.
        if path.startswith('/static/'):
            return self.serve_file(os.path.join(FRONTEND,path[len('/static/'):]))
        if not path.startswith('/api/'):
            requested=os.path.abspath(os.path.join(FRONTEND,path.lstrip('/')))
            frontend_root=os.path.abspath(FRONTEND)
            if requested.startswith(frontend_root) and os.path.isfile(requested):
                return self.serve_file(requested)
        if path.startswith('/api/health'):
            return self.send_json({'ok':True,'version':'18.0','database':DB_PATH,'time':now(),'encryption':'v18 enabled'})
        if path.startswith('/api/security/status'):
            self.user(True)
            return self.send_json({'ok':True,'version':'18.0','encryption':'DPNENCv2 authenticated envelope encryption','master_key_file':MASTER_KEY_FILE,'encrypted_tables':sorted(ENCRYPTED_COLUMNS.keys()),'note':'Search/routing metadata remains plaintext; sensitive content and file data are encrypted.'})
        if path.startswith('/api/backup/encrypted'):
            self.user(True)
            data={t:q(f'SELECT * FROM {t} ORDER BY id') for t in TABLES if t!='settings'}; data['settings']=q('SELECT * FROM settings ORDER BY key'); data['db_meta']=q('SELECT * FROM db_meta ORDER BY key'); data['exported']=now(); data['encrypted_backup']=True
            payload=encrypt_text(json.dumps(data))
            return self.send_json({'format':'DPNENCv2','created':now(),'payload':payload})
        if path.startswith('/api/backup'):
            self.user(True); data={t:q(f'SELECT * FROM {t} ORDER BY id') for t in TABLES if t!='settings'}; data['settings']=q('SELECT * FROM settings ORDER BY key'); data['db_meta']=q('SELECT * FROM db_meta ORDER BY key'); data['exported']=now(); data['note']='Use /api/backup/encrypted for encrypted export.'; return self.send_json(data)


        if path in ('/api/realtime/summary','/api/realtime/dashboard'):
            u=self.user()
            cache_key=str(u.get('id') or u.get('email') or 'anon')
            qs_rt=parse_qs(urlparse(self.path).query)
            force_live=(qs_rt.get('live') or qs_rt.get('force') or ['0'])[0] in ('1','true','yes')
            cached=SUMMARY_CACHE.get(cache_key)
            if (not force_live) and cached and (time.time()-cached.get('at',0)) < float(os.environ.get('DPN_SUMMARY_CACHE_SECONDS','8')):
                return self.send_json(cached.get('payload',{}))
            rank=CLEARANCE_RANK.get(u.get('clearance','Green'),1)
            ceo=bool(u.get('is_ceo'))
            conn=db()
            def rows(sql, params=()):
                try: return [dict(r) for r in conn.execute(sql, params).fetchall()]
                except Exception: return []
            def count(sql, params=()):
                try:
                    r=conn.execute(sql, params).fetchone()
                    return int((r['count'] if r and 'count' in r.keys() else r[0]) or 0)
                except Exception: return 0
            if ceo:
                servers=rows('SELECT id,name,host,port,agent_id,role,status,power_state,cpu,ram,disk,latency_ms,last_check,clearance_required,system_type FROM servers ORDER BY id DESC')
                doors=rows('SELECT id,name,clearance_required,state,status,last_event FROM doors ORDER BY id DESC')
                agents=runtime_table_rows('agent_hosts', rows('SELECT agent_id,hostname,ip,os,version,status,cpu,ram,disk,uptime,services,last_seen FROM agent_hosts ORDER BY last_seen DESC LIMIT 100'))
                alerts=rows('SELECT id,source,severity,title,status,created,clearance_required FROM alerts ORDER BY id DESC LIMIT 50')
                cams=rows('SELECT id,name,location,status,recording,motion_status,clearance_required,last_event FROM cctv_cameras ORDER BY id DESC')
                rfid_cards=rows('SELECT id,card_uid,assigned_user_id,clearance,status,issued FROM rfid_cards ORDER BY id DESC LIMIT 100')
                door_events=rows('SELECT id,door_id,card_uid,decision,reason,created FROM door_events ORDER BY id DESC LIMIT 40')
                inventory_count=count('SELECT COUNT(*) AS count FROM inventory')
                users_count=count('SELECT COUNT(*) AS count FROM users')
                email_unread=count('SELECT COUNT(*) AS count FROM emails WHERE folder="Inbox" AND is_read=0')
            else:
                servers=rows('SELECT id,name,host,port,agent_id,role,status,power_state,cpu,ram,disk,latency_ms,last_check,clearance_required,system_type FROM servers WHERE CASE clearance_required WHEN "Purple" THEN 4 WHEN "Red" THEN 3 WHEN "Yellow" THEN 2 ELSE 1 END <= ? ORDER BY id DESC',(rank,))
                doors=rows('SELECT id,name,clearance_required,state,status,last_event FROM doors WHERE CASE clearance_required WHEN "Purple" THEN 4 WHEN "Red" THEN 3 WHEN "Yellow" THEN 2 ELSE 1 END <= ? ORDER BY id DESC',(rank,))
                agents=runtime_table_rows('agent_hosts', rows('SELECT agent_id,hostname,ip,os,version,status,cpu,ram,disk,uptime,services,last_seen FROM agent_hosts ORDER BY last_seen DESC LIMIT 100')) if can_access(u,'agent_hosts','view') else []
                alerts=rows('SELECT id,source,severity,title,status,created,clearance_required FROM alerts WHERE CASE clearance_required WHEN "Purple" THEN 4 WHEN "Red" THEN 3 WHEN "Yellow" THEN 2 ELSE 1 END <= ? ORDER BY id DESC LIMIT 50',(rank,)) if can_access(u,'alerts','view') else []
                cams=rows('SELECT id,name,location,status,recording,motion_status,clearance_required,last_event FROM cctv_cameras WHERE CASE clearance_required WHEN "Purple" THEN 4 WHEN "Red" THEN 3 WHEN "Yellow" THEN 2 ELSE 1 END <= ? ORDER BY id DESC',(rank,)) if can_access(u,'cctv_cameras','view') else []
                rfid_cards=rows('SELECT id,card_uid,assigned_user_id,clearance,status,issued FROM rfid_cards ORDER BY id DESC LIMIT 100') if can_access(u,'rfid_cards','view') else []
                door_events=rows('SELECT id,door_id,card_uid,decision,reason,created FROM door_events ORDER BY id DESC LIMIT 40') if can_access(u,'door_events','view') else []
                inventory_count=count('SELECT COUNT(*) AS count FROM inventory WHERE CASE clearance_required WHEN "Purple" THEN 4 WHEN "Red" THEN 3 WHEN "Yellow" THEN 2 ELSE 1 END <= ?',(rank,)) if can_access(u,'inventory','view') else 0
                users_count=count('SELECT COUNT(*) AS count FROM users') if can_access(u,'users','view') else 0
                email_unread=count('SELECT COUNT(*) AS count FROM emails WHERE folder="Inbox" AND recipient=? AND is_read=0',(u.get('email',''),))
            # Reuse server-side count logic with fast indexed counts.
            conn.close()
            # v18.36: status is heartbeat based; stale saved Online/Running values display Offline.
            servers=runtime_table_rows('servers', servers)
            doors=runtime_table_rows('doors', doors)
            cams=runtime_table_rows('cctv_cameras', cams)
            # v18.22: dashboard-only dedupe prevents duplicate Active Alert/server cards.
            servers=dedupe_servers_for_dashboard(servers)
            alerts=dedupe_alerts_for_dashboard(alerts)
            open_alerts=len(alerts)  # v18.23 deduped alert count
            online_servers=len([s for s in servers if str(s.get('status','')).lower() in ('online','operational')])
            online_agents=len([a for a in agents if a.get('heartbeat_active')])
            payload={'time':now(),'kpis':{'servers':len(servers),'servers_online':online_servers,'agents':len(agents),'agents_online':online_agents,'doors':len(doors),'users':users_count,'inventory':inventory_count,'cctv':len(cams),'rfid_cards':len(rfid_cards),'open_alerts':open_alerts,'email_unread':email_unread},'servers':servers,'doors':doors,'agents':agents,'alerts':alerts,'cctv_cameras':cams,'rfid_cards':rfid_cards,'door_events':door_events}
            SUMMARY_CACHE[cache_key]={'at':time.time(),'payload':payload}
            return self.send_json(payload)

        if path=='/api/section_counts':
            u=self.user()
            qs_counts=parse_qs(urlparse(self.path).query)
            force_counts=(qs_counts.get('force') or qs_counts.get('t') or ['0'])[0] not in ('0','','false','False','no')
            _sc_key=str(u.get('id') or u.get('email') or 'anon')
            _sc=SECTION_COUNTS_CACHE.get(_sc_key)
            if (not force_counts) and _sc and (time.time()-_sc.get('at',0)) < float(os.environ.get('DPN_SECTION_COUNT_CACHE_SECONDS','12')):
                return self.send_json(_sc.get('payload',{}))
            def safe_count(sql, params=()):
                try:
                    row=q(sql, params, one=True)
                    return int((row or {}).get('count',0) or 0)
                except Exception:
                    return 0
            counts={}
            counts['dashboard']=safe_count('SELECT COUNT(*) AS count FROM alerts WHERE status != "Closed" AND COALESCE(attention_cleared,0)=0') + safe_count('SELECT COUNT(*) AS count FROM servers WHERE COALESCE(attention_cleared,0)=0 AND LOWER(status) NOT IN ("online","operational")')
            counts['servers']=safe_count('SELECT COUNT(*) AS count FROM servers WHERE COALESCE(attention_cleared,0)=0 AND (LOWER(status) NOT IN ("online","operational") OR LOWER(power_state) NOT IN ("running","online","operational"))')
            counts['agent_hosts']=safe_count('SELECT COUNT(*) AS count FROM agent_hosts WHERE COALESCE(attention_cleared,0)=0 AND (last_seen IS NULL OR last_seen="" OR strftime("%s","now") - strftime("%s",last_seen) > '+str(int(AGENT_HEARTBEAT_TIMEOUT or SERVER_HEARTBEAT_TIMEOUT))+')')
            counts['integrations']=safe_count('SELECT COUNT(*) AS count FROM integrations WHERE COALESCE(attention_cleared,0)=0 AND LOWER(status) NOT IN ("active","online")')
            counts['doors']=safe_count('SELECT COUNT(*) AS count FROM doors WHERE COALESCE(attention_cleared,0)=0 AND (LOWER(state) NOT IN ("secured","locked") OR LOWER(status) NOT IN ("online","active"))')
            counts['users']=safe_count('SELECT COUNT(*) AS count FROM users WHERE COALESCE(attention_cleared,0)=0 AND LOWER(status) NOT IN ("active","online")')
            counts['rfid_cards']=safe_count('SELECT COUNT(*) AS count FROM rfid_cards WHERE COALESCE(attention_cleared,0)=0 AND LOWER(status) NOT IN ("active","enabled")')
            counts['clearance_matrix']=0
            counts['inventory']=safe_count('SELECT COUNT(*) AS count FROM inventory WHERE COALESCE(attention_cleared,0)=0 AND (LOWER(status) IN ("maintenance","missing","retired") OR (reorder_level > 0 AND quantity <= reorder_level))')
            if u.get('is_ceo'):
                counts['email']=safe_count('SELECT COUNT(*) AS count FROM emails WHERE folder="Inbox" AND is_read=0')
            else:
                counts['email']=safe_count('SELECT COUNT(*) AS count FROM emails WHERE recipient=? AND folder="Inbox" AND is_read=0',(u.get('email',''),))
            counts['cctv']=safe_count('SELECT COUNT(*) AS count FROM cctv_cameras WHERE COALESCE(attention_cleared,0)=0 AND (LOWER(status) NOT IN ("online","active") OR LOWER(recording) NOT IN ("enabled","recording"))') + safe_count('SELECT COUNT(*) AS count FROM cctv_events WHERE status != "Closed" AND COALESCE(attention_cleared,0)=0')
            counts['alerts']=safe_count('SELECT COUNT(*) AS count FROM alerts WHERE status != "Closed" AND COALESCE(attention_cleared,0)=0')
            counts['door_events']=safe_count('SELECT COUNT(*) AS count FROM door_events WHERE COALESCE(attention_cleared,0)=0 AND LOWER(decision) IN ("denied","failed","blocked")')
            counts['webhook_events']=safe_count('SELECT COUNT(*) AS count FROM webhook_events WHERE COALESCE(attention_cleared,0)=0 AND LOWER(status) NOT IN ("closed","processed","ok")')
            counts['audit_logs']=safe_count('SELECT COUNT(*) AS count FROM audit_logs WHERE COALESCE(audit_status,"OPEN")="OPEN"')
            SECTION_COUNTS_CACHE[_sc_key]={'at':time.time(),'payload':counts}
            return self.send_json(counts)

        if path=='/api/settings/profile':
            u=self.user()
            return self.send_json({'user':{k:u[k] for k in ['id','name','role','clearance','email','extension','rfid','is_ceo','permissions_json']}})
        if path=='/api/me':
            u=self.user(); return self.send_json({'user':{k:u[k] for k in ['id','name','role','clearance','email','extension','rfid','is_ceo','permissions_json']},'modules':{m:can_access(u,m,'view') for m in MODULE_MIN_CLEARANCE}})
        if path.startswith('/api/agent/commands'):
            self.agent_ok(); qs=urlparse(self.path).query; import urllib.parse as up; params=up.parse_qs(qs); agent_id=(params.get('agent_id') or [''])[0]
            if not agent_id: return self.send_json({'error':'agent_id required'},400)
            cmds=q('SELECT * FROM agent_commands WHERE agent_id=? AND status="Pending" ORDER BY id',(agent_id,)); return self.send_json(cmds)
        if path.startswith('/api/monitor/local'):
            self.user(); disk=subprocess.getoutput('wmic logicaldisk get size,freespace,caption' if os.name=='nt' else 'df -h .')
            return self.send_json({'host':socket.gethostname(),'load_1m':os.getloadavg()[0] if hasattr(os,'getloadavg') else 0,'disk':disk,'time':now()})
        if path.startswith('/api/emails/inbox'):
            u=self.user();
            if u.get('is_ceo'):
                return self.send_json(encrypt_email_rows(q('SELECT * FROM emails WHERE folder="Inbox" ORDER BY id DESC')))
            return self.send_json(encrypt_email_rows(q('SELECT * FROM emails WHERE recipient=? AND folder="Inbox" ORDER BY id DESC',(u['email'],))))
        if path.startswith('/api/emails/sent'):
            u=self.user();
            if u.get('is_ceo'):
                return self.send_json(encrypt_email_rows(q('SELECT * FROM emails WHERE folder="Sent" ORDER BY id DESC')))
            return self.send_json(encrypt_email_rows(q('SELECT * FROM emails WHERE sender=? AND folder="Sent" ORDER BY id DESC',(u['email'],))))
        if path.startswith('/api/emails/') and len(path.split('/'))==4:
            u=self.user(); eid=int(path.split('/')[3]); row=q('SELECT * FROM emails WHERE id=?',(eid,),one=True)
            if not row: return self.send_json({'error':'Email not found'},404)
            if not (u.get('is_ceo') or row.get('sender')==u.get('email') or row.get('recipient')==u.get('email') or row.get('folder') in ('Inbox','Sent')): raise PermissionError('Cannot view this email')
            row=encrypt_email_row(row)
            row['attachments']=q('SELECT id,email_id,filename,mime_type,size_bytes,created,encrypted FROM email_attachments WHERE email_id=? ORDER BY id',(eid,))
            execq('UPDATE emails SET is_read=1 WHERE id=?',(eid,))
            return self.send_json(row)
        if path.startswith('/api/email_attachments/'):
            u=self.user(); aid=int(path.rsplit('/',1)[1]); att=q('SELECT * FROM email_attachments WHERE id=?',(aid,),one=True)
            if not att: return self.send_json({'error':'Attachment not found'},404)
            msg=q('SELECT * FROM emails WHERE id=?',(att.get('email_id'),),one=True)
            if not msg or not (u.get('is_ceo') or msg.get('sender')==u.get('email') or msg.get('recipient')==u.get('email')): raise PermissionError('Cannot view this attachment')
            att['data_base64']=decrypt_text(att.get('data_base64',''))
            return self.send_json(att)
        if path.startswith('/api/inventory/') and len(path.split('/'))==4:
            u=self.user(); iid=int(path.split('/')[3]); row=q('SELECT * FROM inventory WHERE id=?',(iid,),one=True)
            if not row: return self.send_json({'error':'Inventory item not found'},404)
            if not u.get('is_ceo') and CLEARANCE_RANK.get(row.get('clearance_required','Green'),1)>CLEARANCE_RANK.get(u.get('clearance','Green'),1): raise PermissionError('Clearance cannot view this inventory item')
            return self.send_json(encrypt_sensitive_row('inventory', row))
        if path.startswith('/api/cctv/events/') and path.endswith('/download'):
            u=self.user(); parts=path.split('/'); event_id=int(parts[4])
            ev=q('SELECT * FROM cctv_events WHERE id=?',(event_id,),one=True)
            if not ev: return self.send_json({'error':'Recording/event not found'},404)
            ev=encrypt_sensitive_row('cctv_events', ev)
            data64=decrypt_text(ev.get('data_base64','')) if ev.get('data_base64') else ''
            if not data64:
                manifest={'event_id':event_id,'camera_id':ev.get('camera_id'),'clip_url':ev.get('clip_url',''),'message':'No local video file was uploaded to ECS for this event yet. Use camera/NVR integration to post data_base64 or clip_url.'}
                data64=base64.b64encode(json.dumps(manifest,indent=2).encode()).decode()
                filename=ev.get('file_name') or f'cctv_event_{event_id}_manifest.json'
                mime='application/json'
            else:
                filename=ev.get('file_name') or f'cctv_event_{event_id}.bin'
                mime='application/octet-stream'
            audit(u.get('email','SYSTEM'),'CCTV_DOWNLOAD',f'Event #{event_id}', entity_type='CCTV', entity_id=str(event_id))
            return self.send_json({'ok':True,'filename':filename,'mime_type':mime,'data_base64':data64})
        if path.startswith('/api/cctv/events/'):
            self.user(); cam_id=int(path.rsplit('/',1)[1]); return self.send_json(q('SELECT * FROM cctv_events WHERE camera_id=? ORDER BY id DESC',(cam_id,)))
        if path.startswith('/api/company_document_folders'):
            u=self.user()
            if not can_access(u,'company_documents','view'): raise PermissionError('Your clearance cannot view company document folders')
            rows=q('SELECT * FROM company_document_folders WHERE COALESCE(status,"Active")!="Deleted" ORDER BY parent_id, name')
            safe=[]
            for r in rows:
                if u.get('is_ceo') or CLEARANCE_RANK.get(r.get('clearance_required','Green'),1)<=CLEARANCE_RANK.get(u.get('clearance','Green'),1):
                    safe.append(encrypt_sensitive_row('company_document_folders', r))
            return self.send_json(safe)
        if path.startswith('/api/company_documents/') and path.endswith('/download'):
            u=self.user(); doc_id=int(path.split('/')[3]); row=q('SELECT * FROM company_documents WHERE id=? AND COALESCE(status,"Active")!="Deleted"',(doc_id,),one=True)
            if not row: return self.send_json({'error':'Document not found'},404)
            if not u.get('is_ceo') and CLEARANCE_RANK.get(row.get('clearance_required','Green'),1)>CLEARANCE_RANK.get(u.get('clearance','Green'),1): raise PermissionError('Your clearance cannot download this document')
            payload=encrypt_sensitive_row('company_documents', row); payload['data_base64']=decrypt_text(payload.get('data_base64',''))
            audit(u['email'],'DOCUMENT_DOWNLOAD',payload.get('title',''), entity_type='DOCUMENT', entity_id=str(doc_id))
            return self.send_json(payload)
        if path.startswith('/api/company_documents'):
            u=self.user()
            if not can_access(u,'company_documents','view'): raise PermissionError('Your clearance cannot view company documents')
            rows=filtered_rows(u,'company_documents')
            rows=[r for r in rows if r.get('status','Active')!='Deleted']
            safe=[]
            for r in rows:
                r=dict(r); r.pop('data_base64',None); safe.append(r)
            return self.send_json(safe)


        # v18.17: fast Command Center pending-command API with server names.
        # v18.36 WatchTower and live device APIs
        if path.startswith('/api/ecs/live') or path.startswith('/api/watchtower/live'):
            self.agent_ok()
            return self.send_json(get_live_snapshot_for_api(None))
        if path.startswith('/api/watchtower/config'):
            u=self.user()
            if not can_access(u,'integrations','view'): raise PermissionError('Your clearance cannot view WatchTower integrations')
            nodes=runtime_table_rows('watchtower_nodes', q('SELECT * FROM watchtower_nodes ORDER BY id DESC'))
            integ=encrypt_sensitive_rows('integrations', q('SELECT * FROM integrations WHERE type="watchtower" OR name LIKE "%WatchTower%" ORDER BY id DESC LIMIT 20'))
            return self.send_json({
                'ok': True,
                'version': '18.37',
                'agent_key_set': bool(AGENT_API_KEY),
                'agent_key_header': 'X-DPN-Agent-Key',
                'endpoints': {
                    'ecs_live_pull': '/api/ecs/live',
                    'watchtower_live_pull': '/api/watchtower/live',
                    'watchtower_data_push': '/api/watchtower/data',
                    'watchtower_heartbeat': '/api/watchtower/heartbeat',
                    'watchtower_event': '/api/watchtower/event',
                    'watchtower_nodes_ui': '/api/watchtower/nodes'
                },
                'payloads': {
                    'heartbeat': {'node_id':'DPN-WATCHTOWER-01','hostname':'watchtower-host','ip':'192.168.1.50','version':'1.0','status':'Online'},
                    'data': {'node_id':'DPN-WATCHTOWER-01','servers':[], 'cctv_cameras':[], 'doors':[], 'alerts':[]},
                    'event': {'type':'watchtower_event','severity':'High','title':'WatchTower Test Event','message':'WatchTower can send events into ECS'}
                },
                'integrations': integ,
                'nodes': nodes,
                'node_count': len(nodes),
                'online_nodes': len([n for n in nodes if n.get('heartbeat_active')])
            })
        if path.startswith('/api/watchtower/nodes'):
            u=self.user(True)
            return self.send_json(runtime_table_rows('watchtower_nodes', q('SELECT * FROM watchtower_nodes ORDER BY id DESC')))
        if path.startswith('/api/cctv/') and path.endswith('/recordings'):
            u=self.user(); cam_id=int(path.split('/')[3])
            cam=q('SELECT * FROM cctv_cameras WHERE id=?',(cam_id,),one=True)
            if not cam: return self.send_json({'error':'Camera not found'},404)
            rows=q('SELECT id,camera_id,event_type,severity,message,clip_url,status,created,download_token,file_name FROM cctv_events WHERE camera_id=? ORDER BY id DESC LIMIT 200',(cam_id,))
            return self.send_json(rows)
        if path.startswith('/api/agent_commands/pending'):
            u=self.user(True)
            rows=q("""SELECT ac.id, ac.agent_id, ac.server_id, ac.command, ac.status, ac.issued_by, ac.created, ac.completed, ac.result,
                             COALESCE(s.name,'Unassigned System') AS server_name, COALESCE(s.system_type,'Server') AS system_type
                      FROM agent_commands ac
                      LEFT JOIN servers s ON s.id=ac.server_id
                      WHERE ac.status='Pending'
                      ORDER BY ac.id DESC LIMIT 200""")
            return self.send_json(rows)

        if path.startswith('/api/door_events/feed'):
            u=self.user()
            if not can_access(u,'door_events','view'): raise PermissionError('Your clearance cannot view door events')
            limit=200
            try:
                qs=parse_qs(urlparse(self.path).query); limit=min(max(int((qs.get('limit') or ['200'])[0] or 200),25),500)
            except Exception: pass
            rows=q('''SELECT de.*,
                             COALESCE(NULLIF(de.door_name,''),d.name,'Door #'||de.door_id) AS feed_door_name,
                             COALESCE(NULLIF(de.actor_name,''),u.name,'System / Controller') AS feed_actor_name,
                             COALESCE(NULLIF(de.actor_email,''),u.email,'') AS feed_actor_email
                      FROM door_events de
                      LEFT JOIN doors d ON d.id=de.door_id
                      LEFT JOIN rfid_cards rc ON rc.card_uid=de.card_uid
                      LEFT JOIN users u ON u.id=rc.assigned_user_id
                      ORDER BY de.id DESC LIMIT '''+str(limit))
            for r in rows:
                r['door_name']=r.get('feed_door_name') or r.get('door_name') or ''
                r['actor_name']=r.get('feed_actor_name') or r.get('actor_name') or ''
                r['actor_email']=r.get('feed_actor_email') or r.get('actor_email') or ''
                r['method']=r.get('method') or ('RFID' if r.get('card_uid') else 'Manual/System')
                r['event_action']=r.get('event_action') or r.get('command') or r.get('decision') or 'event'
                r['status']=r.get('status') or r.get('decision') or ''
                r.pop('feed_door_name',None); r.pop('feed_actor_name',None); r.pop('feed_actor_email',None)
            return self.send_json({'rows':rows,'count':len(rows),'time':now()})

        if path.startswith('/api/webhook_events/feed'):
            u=self.user()
            if not can_access(u,'webhook_events','view'): raise PermissionError('Your clearance cannot view webhook events')
            limit=200
            try:
                qs=parse_qs(urlparse(self.path).query); limit=min(max(int((qs.get('limit') or ['200'])[0] or 200),25),500)
            except Exception: pass
            rows=q('''SELECT we.*, COALESCE(NULLIF(we.integration_name,''),i.name,'') AS feed_integration_name
                      FROM webhook_events we
                      LEFT JOIN integrations i ON i.id=we.integration_id
                      ORDER BY we.id DESC LIMIT '''+str(limit))
            for r in rows:
                r['integration_name']=r.get('feed_integration_name') or r.get('integration_name') or ''
                payload=str(r.get('payload') or '')
                if not r.get('title') and payload:
                    try:
                        jp=json.loads(payload);
                        if isinstance(jp,dict):
                            r['title']=jp.get('title','') or jp.get('name','') or jp.get('type','') or ''
                            r['message']=r.get('message') or jp.get('message','') or jp.get('details','') or ''
                            r['severity']=r.get('severity') or jp.get('severity','') or ''
                    except Exception: pass
                r['payload_preview']=payload[:500]
                r.pop('feed_integration_name',None)
            return self.send_json({'rows':rows,'count':len(rows),'time':now()})

        if path.startswith('/api/audit_logs/fast'):
            u=self.user()
            if not can_access(u,'audit_logs','view'): raise PermissionError('Your clearance cannot view audit logs')
            qs=parse_qs(urlparse(self.path).query)
            status=(qs.get('status') or ['active'])[0].strip().upper()
            search=(qs.get('q') or [''])[0].strip()
            limit=min(max(int((qs.get('limit') or ['150'])[0] or 150),25),300)
            where=[]; params=[]
            if status in ('OPEN','ACKNOWLEDGED','ARCHIVED','DELETED'):
                where.append('COALESCE(audit_status,"OPEN")=?'); params.append(status)
            elif status=='ALL':
                where.append('COALESCE(audit_status,"OPEN") != "DELETED"')
            else:
                where.append('COALESCE(audit_status,"OPEN") IN ("OPEN","ACKNOWLEDGED")')
            if search:
                like='%'+search+'%'
                where.append('(actor_name LIKE ? OR actor_email LIKE ? OR action LIKE ? OR event_type LIKE ? OR entity_type LIKE ? OR entity_id LIKE ?)')
                params.extend([like]*6)
            if not u.get('is_ceo'):
                where.append('actor_clearance_level <= ?'); params.append(CLEARANCE_RANK.get(u.get('clearance','Green'),1))
            wh=(' WHERE '+ ' AND '.join(where)) if where else ''
            rows_fast=q('SELECT id,audit_status,actor_name,actor_email,actor_role,actor_clearance,actor_clearance_level,event_type,entity_type,entity_id,action,reviewed_by,reviewed_at,archived_by,archived_at,created FROM audit_logs'+wh+' ORDER BY id DESC LIMIT '+str(limit), tuple(params))
            stats={}
            for st in ('OPEN','ACKNOWLEDGED','ARCHIVED'):
                try: stats[st]=q('SELECT COUNT(*) AS count FROM audit_logs WHERE COALESCE(audit_status,"OPEN")=?',(st,),one=True).get('count',0)
                except Exception: stats[st]=0
            return self.send_json({'rows':rows_fast,'stats':stats,'limit':limit})

        if path.startswith('/api/integrations/fast'):
            u=self.user()
            if not can_access(u,'integrations','view'): raise PermissionError('Your clearance cannot view integrations')
            qs_fast=parse_qs(urlparse(self.path).query)
            lite=(qs_fast.get('lite') or ['0'])[0] in ('1','true','yes')
            lim=40 if lite else 100
            ints=encrypt_sensitive_rows('integrations', q('SELECT id,name,type,endpoint,api_key,status,notes,created,attention_cleared FROM integrations ORDER BY id DESC LIMIT '+str(lim)))
            rules=q('SELECT id,name,source,event_type,min_severity,action,enabled,created FROM webhook_rules ORDER BY id DESC LIMIT '+str(lim)) if can_access(u,'webhook_rules','view') else []
            events=q('SELECT id,source,event_type,status,created,attention_cleared FROM webhook_events ORDER BY id DESC LIMIT '+str(40 if lite else 75)) if can_access(u,'webhook_events','view') else []
            cmds=q('''SELECT ac.id, ac.agent_id, ac.server_id, ac.command, ac.status, ac.issued_by, ac.created, ac.completed,
                             COALESCE(s.name,'Unassigned System') AS server_name
                      FROM agent_commands ac
                      LEFT JOIN servers s ON s.id=ac.server_id
                      ORDER BY CASE WHEN ac.status='Pending' THEN 0 ELSE 1 END, ac.id DESC LIMIT '''+str(40 if lite else 75)) if can_access(u,'agent_commands','view') else []
            counts={
                'integrations': len(ints),
                'rules': len(rules),
                'events': q('SELECT COUNT(*) AS count FROM webhook_events',one=True).get('count',0) if can_access(u,'webhook_events','view') else 0,
                'pending_commands': q('SELECT COUNT(*) AS count FROM agent_commands WHERE status="Pending"',one=True).get('count',0) if can_access(u,'agent_commands','view') else 0
            }
            return self.send_json({'integrations':ints,'rules':rules,'events':events,'commands':cmds,'counts':counts})

        if path.startswith('/api/audit_logs'):
            u=self.user()
            if not can_access(u,'audit_logs','view'): raise PermissionError('Your clearance cannot view audit logs')
            qs=parse_qs(urlparse(self.path).query)
            fields={'user':'actor_name','role':'actor_role','clearance':'actor_clearance','server':'entity_id','door':'entity_id','rfid':'entity_id','cctv':'entity_id','executive_order':'entity_id','ert':'entity_id','event':'event_type'}
            where=[]; params=[]
            status=(qs.get('status') or ['active'])[0].strip().upper()
            if status in ('OPEN','ACKNOWLEDGED','ARCHIVED','DELETED'):
                where.append('COALESCE(audit_status,"OPEN")=?'); params.append(status)
            elif status=='ALL':
                where.append('COALESCE(audit_status,"OPEN") != "DELETED"')
            else:
                where.append('COALESCE(audit_status,"OPEN") IN ("OPEN","ACKNOWLEDGED")')
            for key,colname in fields.items():
                val=(qs.get(key) or [''])[0].strip()
                if val:
                    if key in ('server','door','rfid','cctv','executive_order','ert'):
                        where.append('(entity_type=? AND entity_id LIKE ?)'); params.extend([key.upper(),'%'+val+'%'])
                    else:
                        where.append(f'{colname} LIKE ?'); params.append('%'+val+'%')
            if not u.get('is_ceo'):
                where.append('actor_clearance_level <= ?'); params.append(CLEARANCE_RANK.get(u.get('clearance','Green'),1))
            sql='SELECT * FROM audit_logs' + (' WHERE '+ ' AND '.join(where) if where else '') + ' ORDER BY id DESC LIMIT 500'
            return self.send_json(encrypt_sensitive_rows('audit_logs', q(sql, tuple(params))))

        if path.startswith('/api/'):
            u=self.user(); table=path.split('/')[2]
            if table in TABLES:
                if not can_access(u,table,'view'): raise PermissionError('Your clearance cannot view this module')
                return self.send_json(filtered_rows(u,table))
        return self.send_json({'error':'Not found'},404)
    def route_post(self):
        apply_due_door_autolocks()
        path=urlparse(self.path).path; data=self.read_json()

        def hard_clear_section_attention(section, user_obj):
            section=str(section or '').strip().lower()
            cleared=0
            def upd(sql, params=()):
                nonlocal cleared
                conn=db(); cur=conn.execute(sql, params); conn.commit();
                try: cleared += max(0, int(cur.rowcount if cur.rowcount is not None else 0))
                except Exception: pass
                conn.close()
            # Hard clear intentionally clears the attention flag for the whole section.
            # This fixes stale/numbered badges that were not clearing because older logic only
            # cleared rows matching a narrow status condition. Records stay in the database.
            if section in ('alerts','dashboard'):
                upd('UPDATE alerts SET status="Closed", attention_cleared=1 WHERE status != "Closed" OR COALESCE(attention_cleared,0)=0')
            if section in ('servers','dashboard'):
                upd('UPDATE servers SET attention_cleared=1 WHERE COALESCE(attention_cleared,0)=0')
                upd('UPDATE agent_hosts SET attention_cleared=1 WHERE COALESCE(attention_cleared,0)=0')
            if section=='agent_hosts':
                upd('UPDATE agent_hosts SET attention_cleared=1 WHERE COALESCE(attention_cleared,0)=0')
            if section=='integrations':
                upd('UPDATE integrations SET attention_cleared=1 WHERE COALESCE(attention_cleared,0)=0')
                upd('UPDATE webhook_events SET status="Processed", attention_cleared=1 WHERE COALESCE(attention_cleared,0)=0')
            if section=='doors':
                upd('UPDATE doors SET attention_cleared=1 WHERE COALESCE(attention_cleared,0)=0')
            if section=='users':
                upd('UPDATE users SET attention_cleared=1 WHERE COALESCE(attention_cleared,0)=0')
            if section=='rfid_cards':
                upd('UPDATE rfid_cards SET attention_cleared=1 WHERE COALESCE(attention_cleared,0)=0')
            if section=='inventory':
                upd('UPDATE inventory SET attention_cleared=1 WHERE COALESCE(attention_cleared,0)=0')
            if section=='email':
                if user_obj.get('is_ceo'):
                    upd('UPDATE emails SET is_read=1 WHERE folder="Inbox" AND is_read=0')
                else:
                    upd('UPDATE emails SET is_read=1 WHERE recipient=? AND folder="Inbox" AND is_read=0',(user_obj.get('email',''),))
            if section=='cctv':
                upd('UPDATE cctv_cameras SET attention_cleared=1 WHERE COALESCE(attention_cleared,0)=0')
                upd('UPDATE cctv_events SET status="Closed", attention_cleared=1 WHERE status != "Closed" OR COALESCE(attention_cleared,0)=0')
            if section=='door_events':
                upd('UPDATE door_events SET attention_cleared=1 WHERE COALESCE(attention_cleared,0)=0')
            if section=='webhook_events':
                upd('UPDATE webhook_events SET status="Processed", attention_cleared=1 WHERE COALESCE(attention_cleared,0)=0')
            if section=='audit_logs':
                upd('UPDATE audit_logs SET audit_status="ACKNOWLEDGED", reviewed_by=?, reviewed_at=? WHERE COALESCE(audit_status,"OPEN")="OPEN"',(user_obj.get('email','SYSTEM'),now()))
            if cleared:
                execq('INSERT INTO section_clears(user_email,section_key,cleared_at,cleared_count) VALUES(?,?,?,?)',(user_obj.get('email','SYSTEM'),section,now(),cleared))
            return cleared

        if path == '/api/sections/clear_all_numbered':
            u=self.user()
            requested=data.get('sections') or []
            if not isinstance(requested,list): requested=[]
            valid={'dashboard','servers','agent_hosts','integrations','doors','users','rfid_cards','inventory','email','cctv','alerts','door_events','webhook_events','audit_logs'}
            sections=[str(x).strip().lower() for x in requested if str(x).strip().lower() in valid]
            if not sections:
                sections=list(valid)
            cleared_by_section={}
            total=0
            for section in sections:
                try:
                    n=hard_clear_section_attention(section,u); cleared_by_section[section]=n; total+=n
                except Exception as e:
                    cleared_by_section[section]=0
            audit(u.get('email','SYSTEM'),'CLEAR_ALL_NUMBERED_SECTION_ALERTS',json.dumps(cleared_by_section), entity_type='ALERT', entity_id='all_numbered', event_type='CLEAR_SECTION')
            invalidate_runtime_caches()
            return self.send_json({'ok':True,'cleared':total,'cleared_by_section':cleared_by_section,'message':f'Cleared/acknowledged {total} numbered attention item(s).'})

        if path.startswith('/api/sections/') and path.endswith('/clear'):
            u=self.user()
            section=path.split('/')[3]
            if not section: return self.send_json({'error':'section required'},400)
            cleared=hard_clear_section_attention(section,u)
            audit(u.get('email','SYSTEM'),'CLEAR_SECTION_ALERTS',f'{section}: {cleared} item(s) cleared', entity_type='ALERT', entity_id=section, event_type='CLEAR_SECTION')
            invalidate_runtime_caches()
            return self.send_json({'ok':True,'section':section,'cleared':cleared,'message':f'Cleared/acknowledged {cleared} item(s) in {section}'})

        if path.startswith('/api/audit_logs/') and path.endswith('/clear'):
            u=self.user(True)
            parts=path.split('/')
            target=parts[3] if len(parts)>3 else ''
            ids=data.get('ids') or []
            if target=='all':
                rows=q('SELECT id FROM audit_logs WHERE COALESCE(audit_status,"OPEN")="OPEN"')
                ids=[r['id'] for r in rows]
            if not ids: return self.send_json({'ok':True,'updated':0,'message':'No open audit logs to clear'})
            ph=','.join('?' for _ in ids)
            execq(f'UPDATE audit_logs SET audit_status="ACKNOWLEDGED", reviewed_by=?, reviewed_at=? WHERE id IN ({ph})',(u.get('email','SYSTEM'),now(),*ids))
            audit(u.get('email','SYSTEM'),'AUDIT_CLEAR',f'Cleared/acknowledged {len(ids)} audit log(s)', entity_type='AUDIT', entity_id=','.join(map(str,ids[:20])), event_type='AUDIT_CLEAR')
            return self.send_json({'ok':True,'updated':len(ids),'message':f'Cleared {len(ids)} audit log(s)'})

        if path.startswith('/api/audit_logs/') and path.endswith('/archive'):
            u=self.user(True)
            parts=path.split('/')
            target=parts[3] if len(parts)>3 else ''
            ids=data.get('ids') or []
            if target=='all':
                rows=q('SELECT id FROM audit_logs WHERE COALESCE(audit_status,"OPEN") IN ("OPEN","ACKNOWLEDGED")')
                ids=[r['id'] for r in rows]
            if not ids: return self.send_json({'ok':True,'updated':0,'message':'No audit logs to archive'})
            ph=','.join('?' for _ in ids)
            execq(f'UPDATE audit_logs SET audit_status="ARCHIVED", archived_by=?, archived_at=? WHERE id IN ({ph})',(u.get('email','SYSTEM'),now(),*ids))
            audit(u.get('email','SYSTEM'),'AUDIT_ARCHIVE',f'Archived {len(ids)} audit log(s)', entity_type='AUDIT', entity_id=','.join(map(str,ids[:20])), event_type='AUDIT_ARCHIVE')
            return self.send_json({'ok':True,'updated':len(ids),'message':f'Archived {len(ids)} audit log(s)'})

        if path=='/api/audit_logs/delete_archived':
            u=self.user(True)
            if not u.get('is_ceo'): raise PermissionError('Only the CEO/Purple executive account can delete archived audit logs')
            rows=q('SELECT id FROM audit_logs WHERE COALESCE(audit_status,"OPEN")="ARCHIVED"')
            ids=[r['id'] for r in rows]
            if not ids: return self.send_json({'ok':True,'deleted':0,'message':'No archived logs to delete'})
            execq('UPDATE audit_logs SET audit_status="DELETED", deleted_by=?, deleted_at=? WHERE COALESCE(audit_status,"OPEN")="ARCHIVED"',(u.get('email','SYSTEM'),now()))
            audit(u.get('email','SYSTEM'),'AUDIT_DELETE_ARCHIVED',f'Marked {len(ids)} archived audit log(s) as deleted', entity_type='AUDIT', entity_id='ARCHIVED', event_type='AUDIT_DELETE')
            return self.send_json({'ok':True,'deleted':len(ids),'message':f'Deleted {len(ids)} archived audit log(s) from active/archive views'})



        # v18.40: integration API key / endpoint editing from Integrations section.
        if path=='/api/integrations':
            u=self.user()
            if not can_access(u,'integrations','add'): raise PermissionError('Your clearance cannot add integrations')
            name=(data.get('name') or '').strip()
            if not name: return self.send_json({'error':'Integration name required'},400)
            iid=execq('INSERT INTO integrations(name,type,endpoint,api_key,status,notes,created) VALUES(?,?,?,?,?,?,?)',(
                name,
                (data.get('type') or 'custom').strip(),
                (data.get('endpoint') or '').strip(),
                encrypt_text(data.get('api_key',''),'integrations.api_key') if data.get('api_key','') else '',
                (data.get('status') or 'Active').strip(),
                encrypt_text(data.get('notes',''),'integrations.notes') if data.get('notes','') else '',
                now()
            ))
            audit(u.get('email','SYSTEM'),'INTEGRATION_ADD',name, entity_type='INTEGRATION', entity_id=str(iid), event_type='INTEGRATION')
            log_webhook_event('ECS Integrations','integration_added',{'id':iid,'name':name,'type':data.get('type'),'endpoint':data.get('endpoint')},'Received',title='Integration Added',message=f'Integration added: {name}',integration_id=iid,integration_name=name,endpoint=(data.get('endpoint') or ''),actor=u.get('email','SYSTEM'))
            invalidate_runtime_caches()
            return self.send_json({'ok':True,'id':iid,'message':'Integration added'})

        if path.startswith('/api/integrations/') and path.endswith('/config'):
            u=self.user()
            if not can_access(u,'integrations','edit'): raise PermissionError('Your clearance cannot edit integrations')
            parts=path.split('/')
            integration_id=int(parts[3])
            old=q('SELECT * FROM integrations WHERE id=?',(integration_id,),one=True)
            if not old: return self.send_json({'error':'Integration not found'},404)
            name=(data.get('name', old.get('name','')) or '').strip()
            typ=(data.get('type', old.get('type','')) or '').strip()
            endpoint=(data.get('endpoint', old.get('endpoint','')) or '').strip()
            status=(data.get('status', old.get('status','Active')) or 'Active').strip()
            # Incoming rows from the UI contain the decrypted value returned by /api/integrations/fast.
            # Store secrets encrypted again so the database stays protected after editing.
            api_key=data.get('api_key', decrypt_text(old.get('api_key','')))
            notes=data.get('notes', decrypt_text(old.get('notes','')))
            execq('UPDATE integrations SET name=?,type=?,endpoint=?,api_key=?,status=?,notes=?,attention_cleared=0 WHERE id=?',(
                name,typ,endpoint,
                encrypt_text(api_key,'integrations.api_key') if api_key else '',
                status,
                encrypt_text(notes,'integrations.notes') if notes else '',
                integration_id
            ))
            audit(u.get('email','SYSTEM'),'INTEGRATION_UPDATE',f'Updated integration #{integration_id}: {name}', entity_type='INTEGRATION', entity_id=str(integration_id), event_type='INTEGRATION')
            log_webhook_event('ECS Integrations','integration_updated',{'id':integration_id,'name':name,'type':typ,'endpoint':endpoint,'status':status},'Received',title='Integration Updated',message=f'Integration updated: {name}',integration_id=integration_id,integration_name=name,endpoint=endpoint,actor=u.get('email','SYSTEM'))
            invalidate_runtime_caches()
            return self.send_json({'ok':True,'id':integration_id,'message':'Integration saved'})

        # v18.40: cancel all queued agent commands from Integrations without looping command-by-command in the browser.
        if path=='/api/agent_commands/cancel_all':
            u=self.user(True)
            rows=q('SELECT id,server_id,agent_id,command FROM agent_commands WHERE status="Pending" ORDER BY id')
            if not rows:
                return self.send_json({'ok':True,'cancelled':0,'message':'No pending queued commands to cancel'})
            reason=data.get('reason','Cancelled from Integrations section')
            execq('UPDATE agent_commands SET status=?, result=?, completed=? WHERE status="Pending"',(
                'Cancelled',
                json.dumps({'cancelled_by':u.get('email','SYSTEM'),'reason':reason}),
                now()
            ))
            audit(u.get('email','SYSTEM'),'AGENT_COMMAND_CANCEL_ALL',f'Cancelled {len(rows)} pending command(s)', entity_type='AGENT_COMMAND', entity_id='all_pending', event_type='AGENT_COMMAND')
            invalidate_runtime_caches()
            return self.send_json({'ok':True,'cancelled':len(rows),'message':f'Cancelled {len(rows)} pending queued command(s)'})

        # v18.17: cancel a queued agent command before the monitoring agent picks it up.
        if path.startswith('/api/agent_commands/') and path.endswith('/cancel'):
            u=self.user(True)
            parts=path.split('/')
            command_id=int(parts[3])
            row=q('SELECT * FROM agent_commands WHERE id=?',(command_id,),one=True)
            if not row: return self.send_json({'error':'Agent command not found'},404)
            if str(row.get('status','')).lower() != 'pending':
                return self.send_json({'error':'Only Pending commands can be cancelled','status':row.get('status')},400)
            execq('UPDATE agent_commands SET status=?, result=?, completed=? WHERE id=?',('Cancelled',json.dumps({'cancelled_by':u.get('email','SYSTEM'),'reason':data.get('reason','Cancelled from Command Center')}),now(),command_id))
            if row.get('server_id'):
                execq('UPDATE servers SET power_state=?, status=? WHERE id=?',('Running','Online',row.get('server_id')))
            audit(u.get('email','SYSTEM'),'AGENT_COMMAND_CANCEL',f'Cancelled queued command #{command_id}', entity_type='AGENT_COMMAND', entity_id=str(command_id))
            try: invalidate_runtime_caches()
            except Exception: pass
            return self.send_json({'ok':True,'id':command_id,'status':'Cancelled','message':f'Command #{command_id} cancelled'})

        # v18.37 Integrations-section WatchTower bridge helpers. These require a logged-in Purple/CEO user,
        # so admins can configure and test the bridge from the Integrations page without exposing agent keys in client code.
        if path=='/api/watchtower/register-integration':
            u=self.user()
            if not can_access(u,'integrations','edit'): raise PermissionError('Your clearance cannot edit WatchTower integrations')
            endpoint=data.get('endpoint','/api/watchtower/data')
            notes=data.get('notes','DPN WatchTower bridge for live ECS data exchange')
            status=data.get('status','Active')
            row=q('SELECT id FROM integrations WHERE name=? OR type=?',('DPN WatchTower Bridge','watchtower'),one=True)
            if row:
                execq('UPDATE integrations SET name=?,type=?,endpoint=?,api_key=?,status=?,notes=? WHERE id=?',('DPN WatchTower Bridge','watchtower',endpoint,AGENT_API_KEY,status,notes,row['id']))
                iid=row['id']
            else:
                iid=execq('INSERT INTO integrations(name,type,endpoint,api_key,status,notes,created) VALUES(?,?,?,?,?,?,?)',('DPN WatchTower Bridge','watchtower',endpoint,AGENT_API_KEY,status,notes,now()))
            audit(u.get('email','SYSTEM'),'WATCHTOWER_INTEGRATION_SAVE','Configured DPN WatchTower Bridge', entity_type='INTEGRATION', entity_id=str(iid))
            log_webhook_event('DPN WatchTower','watchtower_integration_saved',{'id':iid,'endpoint':endpoint,'status':status,'notes':notes},'Received',title='WatchTower Bridge Saved',message='Configured DPN WatchTower Bridge integration',integration_id=iid,integration_name='DPN WatchTower Bridge',endpoint=endpoint,actor=u.get('email','SYSTEM'))
            invalidate_runtime_caches()
            return self.send_json({'ok':True,'id':iid,'message':'DPN WatchTower Bridge integration saved'})
        if path=='/api/watchtower/test-event':
            u=self.user()
            if not can_access(u,'integrations','edit'): raise PermissionError('Your clearance cannot test WatchTower integrations')
            payload={
                'type': data.get('type','watchtower_test'),
                'severity': data.get('severity','High'),
                'title': data.get('title','DPN WatchTower Integration Test'),
                'message': data.get('message','Test event generated from ECS Integrations section'),
                'created_by': u.get('email','SYSTEM'),
                'time': now()
            }
            log_webhook_event('DPN WatchTower',payload['type'],payload,'Received',severity=payload.get('severity',''),title=payload.get('title',''),message=payload.get('message',''),integration_name='DPN WatchTower Bridge',endpoint='/api/watchtower/test-event',actor=u.get('email','SYSTEM'))
            if payload.get('severity') in ('High','Critical','Emergency'):
                execq('INSERT INTO alerts(source,severity,title,message,status,created,clearance_required) VALUES(?,?,?,?,?,?,?)',('DPN WatchTower',payload['severity'],payload['title'],payload['message'],'Open',now(),'Red'))
            audit(u.get('email','SYSTEM'),'WATCHTOWER_TEST_EVENT','Created WatchTower integration test event', entity_type='INTEGRATION', entity_id='watchtower')
            invalidate_runtime_caches()
            return self.send_json({'ok':True,'message':'WatchTower test event created', 'payload':payload})

        # v18.36 WatchTower and live device heartbeat/control APIs
        if path in ('/api/watchtower/heartbeat','/api/watchtower/data'):
            self.agent_ok()
            node_id=data.get('node_id') or data.get('agent_id') or 'DPN-WATCHTOWER'
            payload=json.dumps(data)[:20000]
            execq('INSERT INTO watchtower_nodes(node_id,hostname,ip,version,status,last_seen,payload) VALUES(?,?,?,?,?,?,?) ON CONFLICT(node_id) DO UPDATE SET hostname=excluded.hostname, ip=excluded.ip, version=excluded.version, status=excluded.status, last_seen=excluded.last_seen, payload=excluded.payload',
                  (node_id,data.get('hostname','DPN WatchTower'),data.get('ip',''),data.get('version','1.0'),data.get('status','Online'),now(),payload))
            # Optional inbound live data from WatchTower: merge status/events into ECS.
            for srv in data.get('servers',[]) or []:
                name=srv.get('name') or srv.get('agent_id')
                if not name: continue
                execq('INSERT INTO servers(name,host,port,role,status,last_check,clearance_required,agent_id,power_state,system_type,cpu,ram,disk,latency_ms) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(name) DO UPDATE SET host=COALESCE(NULLIF(excluded.host,""),servers.host), status=excluded.status, last_check=excluded.last_check, agent_id=COALESCE(NULLIF(excluded.agent_id,""),servers.agent_id), power_state=excluded.power_state, cpu=excluded.cpu, ram=excluded.ram, disk=excluded.disk, latency_ms=excluded.latency_ms',
                      (name,srv.get('host',''),int(srv.get('port',80) or 80),srv.get('role','WatchTower Monitored'),srv.get('status','Online'),now(),srv.get('clearance_required','Red'),srv.get('agent_id',name),srv.get('power_state','Running'),srv.get('system_type','Server'),float(srv.get('cpu',0) or 0),float(srv.get('ram',0) or 0),float(srv.get('disk',0) or 0),float(srv.get('latency_ms',0) or 0)))
            for cam in data.get('cctv_cameras',[]) or []:
                name=cam.get('name')
                if not name: continue
                execq('INSERT INTO cctv_cameras(name,location,stream_url,nvr_channel,status,recording,motion_status,clearance_required,notes,last_event,last_seen,controller_type,protocol,vendor,base_url) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(name) DO UPDATE SET location=excluded.location, stream_url=COALESCE(NULLIF(excluded.stream_url,""),cctv_cameras.stream_url), nvr_channel=excluded.nvr_channel, status=excluded.status, recording=excluded.recording, motion_status=excluded.motion_status, last_event=excluded.last_event, last_seen=excluded.last_seen, base_url=COALESCE(NULLIF(excluded.base_url,""),cctv_cameras.base_url)',
                      (name,cam.get('location',''),cam.get('stream_url',''),cam.get('nvr_channel',''),cam.get('status','Online'),cam.get('recording','Enabled'),cam.get('motion_status','Clear'),cam.get('clearance_required','Red'),cam.get('notes','WatchTower imported'),cam.get('last_event',now()),now(),cam.get('controller_type','WatchTower CCTV'),cam.get('protocol','watchtower'),cam.get('vendor',''),cam.get('base_url','')))
            for door in data.get('doors',[]) or []:
                name=door.get('name')
                if not name: continue
                execq('INSERT INTO doors(name,controller_url,clearance_required,state,status,last_event,last_seen,controller_type,protocol,vendor,auto_lock_enabled,auto_lock_seconds) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(name) DO UPDATE SET controller_url=COALESCE(NULLIF(excluded.controller_url,""),doors.controller_url), clearance_required=excluded.clearance_required, state=excluded.state, status=excluded.status, last_event=excluded.last_event, last_seen=excluded.last_seen, controller_type=excluded.controller_type, protocol=excluded.protocol, vendor=excluded.vendor, auto_lock_enabled=excluded.auto_lock_enabled, auto_lock_seconds=excluded.auto_lock_seconds',
                      (name,door.get('controller_url',''),door.get('clearance_required','Red'),door.get('state','Locked'),door.get('status','Online'),door.get('last_event',now()),now(),door.get('controller_type','WatchTower RFID Door'),door.get('protocol','watchtower'),door.get('vendor',''),int(door.get('auto_lock_enabled',1)),int(door.get('auto_lock_seconds',5) or 5)))
            for a in data.get('alerts',[]) or []:
                execq('INSERT INTO alerts(source,severity,title,message,status,created,clearance_required) VALUES(?,?,?,?,?,?,?)',(a.get('source','DPN WatchTower'),a.get('severity','Medium'),a.get('title','WatchTower Alert'),json.dumps(a),'Open',now(),a.get('clearance_required','Red')))
            log_webhook_event('DPN WatchTower','watchtower_data' if path.endswith('/data') else 'watchtower_heartbeat',{'node_id':node_id,'servers':len(data.get('servers',[]) or []),'cctv_cameras':len(data.get('cctv_cameras',[]) or []),'doors':len(data.get('doors',[]) or []),'alerts':len(data.get('alerts',[]) or []),'status':data.get('status','Online')},'Processed',title='WatchTower Data Received',message=f'WatchTower node {node_id} sent live data',integration_name='DPN WatchTower Bridge',endpoint=path,actor=node_id)
            invalidate_runtime_caches()
            return self.send_json({'ok':True,'node_id':node_id,'time':now(),'message':'WatchTower data accepted by ECS'})
        if path=='/api/watchtower/event':
            self.agent_ok()
            log_webhook_event('DPN WatchTower',data.get('type','watchtower_event'),data,'Received',severity=data.get('severity',''),title=data.get('title','WatchTower Event'),message=data.get('message',''),integration_name='DPN WatchTower Bridge',endpoint='/api/watchtower/event',actor='DPN WatchTower')
            if data.get('severity','Medium') in ('High','Critical','Emergency'):
                execq('INSERT INTO alerts(source,severity,title,message,status,created,clearance_required) VALUES(?,?,?,?,?,?,?)',('DPN WatchTower',data.get('severity','High'),data.get('title','WatchTower Event'),json.dumps(data),'Open',now(),data.get('clearance_required','Red')))
            invalidate_runtime_caches()
            return self.send_json({'ok':True})
        if path.startswith('/api/doors/') and path.endswith('/event'):
            self.agent_ok(); door_id=int(path.split('/')[3])
            door=q('SELECT * FROM doors WHERE id=?',(door_id,),one=True)
            if not door: return self.send_json({'error':'Door not found'},404)
            action=data.get('event_action') or data.get('action') or data.get('type') or 'event'
            method=data.get('method') or ('RFID' if data.get('card_uid') else 'Controller')
            decision=data.get('decision') or data.get('status') or ('Unlocked' if str(action).lower()=='unlock' else 'Logged')
            state=data.get('state') or ('Unlocked' if str(action).lower() in ('unlock','unlocked','access_granted') else ('Locked' if str(action).lower() in ('lock','locked','auto_lock') else ''))
            last_event=f'{now()} {method} {action}: {data.get("reason",data.get("message",decision))}'
            execq('UPDATE doors SET status=?, state=COALESCE(NULLIF(? ,""),state), last_seen=?, last_event=? WHERE id=?',(data.get('door_status','Online'),state,now(),last_event,door_id))
            actor_user={'name':data.get('actor_name','') or data.get('user_name','') or data.get('user','Controller'), 'email':data.get('actor_email','') or data.get('user_email','')}
            log_door_event(door, card_uid=data.get('card_uid',''), method=method, event_action=action, command=data.get('command',''), decision=decision, reason=data.get('reason','') or data.get('message',''), actor_user=actor_user, source=data.get('source','Door Controller'), payload=data)
            invalidate_runtime_caches(); return self.send_json({'ok':True,'door_id':door_id,'event_action':action,'time':now()})

        if path.startswith('/api/doors/') and path.endswith('/heartbeat'):
            self.agent_ok(); door_id=int(path.split('/')[3]);
            execq('UPDATE doors SET status=?, state=COALESCE(NULLIF(?,""),state), last_seen=?, last_event=? WHERE id=?',(data.get('status','Online'),data.get('state',''),now(),data.get('last_event',f'{now()} heartbeat'),door_id))
            invalidate_runtime_caches(); return self.send_json({'ok':True,'door_id':door_id,'time':now()})
        if path.startswith('/api/cctv/') and path.endswith('/heartbeat'):
            self.agent_ok(); cam_id=int(path.split('/')[3])
            execq('UPDATE cctv_cameras SET status=?, recording=COALESCE(NULLIF(?,""),recording), motion_status=COALESCE(NULLIF(?,""),motion_status), last_seen=?, last_event=? WHERE id=?',(data.get('status','Online'),data.get('recording',''),data.get('motion_status',''),now(),data.get('last_event',f'{now()} heartbeat'),cam_id))
            invalidate_runtime_caches(); return self.send_json({'ok':True,'camera_id':cam_id,'time':now()})
        if path.startswith('/api/doors/') and path.endswith('/config'):
            u=self.user(True); door_id=int(path.split('/')[3])
            vals=(data.get('name',''),data.get('controller_url',''),data.get('clearance_required','Red'),data.get('state','Locked'),data.get('status','Offline'),data.get('controller_type','Generic RFID Controller'),data.get('protocol','generic_http'),data.get('vendor',''),data.get('api_key',''),data.get('heartbeat_key',''),int(data.get('auto_lock_enabled',1) or 0),max(1,int(data.get('auto_lock_seconds',5) or 5)),data.get('control_mode','local_state_plus_webhook'),data.get('last_event',''),door_id)
            execq('UPDATE doors SET name=?,controller_url=?,clearance_required=?,state=?,status=?,controller_type=?,protocol=?,vendor=?,api_key=?,heartbeat_key=?,auto_lock_enabled=?,auto_lock_seconds=?,control_mode=?,last_event=COALESCE(NULLIF(?,""),last_event) WHERE id=?', vals)
            audit(u.get('email','SYSTEM'),'UPDATE_DOOR_CONFIG',f'Door #{door_id} {data.get("name","")}', entity_type='DOOR', entity_id=str(door_id))
            invalidate_runtime_caches(); return self.send_json({'ok':True,'id':door_id})
        if path.startswith('/api/cctv_cameras/') and path.endswith('/config'):
            u=self.user(True); cam_id=int(path.split('/')[3])
            vals=(data.get('name',''),data.get('location',''),data.get('stream_url',''),data.get('nvr_channel',''),data.get('status','Offline'),data.get('recording','Disabled'),data.get('motion_status','Unknown'),data.get('clearance_required','Red'),data.get('notes',''),data.get('controller_type','Generic NVR / IP Camera'),data.get('protocol','generic_http_rtsp'),data.get('vendor',''),data.get('base_url',''),data.get('api_key',''),data.get('heartbeat_key',''),data.get('recording_path',''),int(data.get('ptz_supported',0) or 0),int(data.get('download_enabled',1) or 0),cam_id)
            execq('UPDATE cctv_cameras SET name=?,location=?,stream_url=?,nvr_channel=?,status=?,recording=?,motion_status=?,clearance_required=?,notes=?,controller_type=?,protocol=?,vendor=?,base_url=?,api_key=?,heartbeat_key=?,recording_path=?,ptz_supported=?,download_enabled=? WHERE id=?', vals)
            audit(u.get('email','SYSTEM'),'UPDATE_CCTV_CONFIG',f'Camera #{cam_id} {data.get("name","")}', entity_type='CCTV', entity_id=str(cam_id))
            invalidate_runtime_caches(); return self.send_json({'ok':True,'id':cam_id})

        if path=='/api/agent/heartbeat':
            self.agent_ok()
            agent_id=data.get('agent_id') or str(uuid.uuid4())
            services=json.dumps(data.get('services',{}))
            cpu_val=float(data.get('cpu',0) or 0); ram_val=float(data.get('ram',0) or 0); disk_val=float(data.get('disk',0) or 0); ping_val=float(data.get('ping_ms', data.get('latency_ms',0)) or 0)
            execq('INSERT INTO agent_hosts(agent_id,hostname,ip,os,version,status,cpu,ram,disk,uptime,services,last_seen) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(agent_id) DO UPDATE SET hostname=excluded.hostname, ip=excluded.ip, os=excluded.os, version=excluded.version, status=excluded.status, cpu=excluded.cpu, ram=excluded.ram, disk=excluded.disk, uptime=excluded.uptime, services=excluded.services, last_seen=excluded.last_seen',
                  (agent_id,data.get('hostname',''),data.get('ip',''),data.get('os',''),data.get('version','1.0'),data.get('status','Online'),cpu_val,ram_val,disk_val,str(data.get('uptime','')),services,now()))
            # Mirror live agent metrics onto the matching server row so Command Center and Servers pages show CPU/RAM/Disk/Ping.
            execq('UPDATE servers SET status=?, power_state=?, cpu=?, ram=?, disk=?, latency_ms=?, last_check=?, hostname=COALESCE(NULLIF(hostname,""),?), operating_system=COALESCE(NULLIF(operating_system,""),?) WHERE agent_id=? OR name=?',
                  (data.get('status','Online'),'Running',cpu_val,ram_val,disk_val,ping_val,now(),data.get('hostname',''),data.get('os',''),agent_id,agent_id))
            # v18.21: HARD FIX for false Agent Resource Warning.
            # The generic Agent Resource Warning has been disabled because healthy live
            # agents such as DPN-118 were still getting flagged from legacy/stale paths.
            # Heartbeats now only update live monitor metrics. Existing generic warnings
            # are auto-closed on every healthy heartbeat so they cannot remain active.
            try:
                alert_source=agent_id or data.get('hostname','agent') or 'agent'
                execq('UPDATE alerts SET status="Closed", attention_cleared=1, message=COALESCE(message,"") || " | Auto-closed by v18.21: generic agent resource warning disabled; live metrics healthy.", created=? WHERE status != "Closed" AND title IN ("Agent Resource Warning","Agent Resource Alert") AND (source=? OR source=? OR source=?)',
                      (now(),alert_source,data.get('hostname','agent'),data.get('hostname','')))
            except Exception as e:
                print('agent generic resource warning cleanup failed',e)
            try:
                cleanup_duplicate_active_alerts()
            except Exception as e:
                print('v18.22 heartbeat duplicate alert cleanup failed', e)
            # v18.11 performance: do not write an audit-log row every 5 seconds for every agent.
            # Enable only for diagnostics with DPN_AUDIT_AGENT_HEARTBEATS=1.
            if os.environ.get('DPN_AUDIT_AGENT_HEARTBEATS','0')=='1':
                audit('AGENT','HEARTBEAT',agent_id)
            invalidate_runtime_caches()
            return self.send_json({'ok':True,'agent_id':agent_id,'time':now()})
        if path=='/api/agent/register':
            self.agent_ok(); agent_id=data.get('agent_id') or 'agent-'+str(uuid.uuid4())[:8]
            execq('INSERT INTO agent_hosts(agent_id,hostname,ip,os,version,status,last_seen) VALUES(?,?,?,?,?,?,?) ON CONFLICT(agent_id) DO UPDATE SET hostname=excluded.hostname, ip=excluded.ip, os=excluded.os, version=excluded.version, status=excluded.status, last_seen=excluded.last_seen',
                  (agent_id,data.get('hostname',''),data.get('ip',''),data.get('os',''),data.get('version','2.0'),'Registered',now()))
            audit('AGENT','REGISTER',agent_id); return self.send_json({'ok':True,'agent_id':agent_id,'server_url':'http://localhost:8080','api_key_hint':'Set DPN_AGENT_API_KEY on the client'})
        if path=='/api/agent/command-result':
            self.agent_ok(); cid=int(data.get('command_id',0)); execq('UPDATE agent_commands SET status=?, result=?, completed=? WHERE id=?',(data.get('status','Completed'),json.dumps(data.get('result',{})),now(),cid)); audit('AGENT','COMMAND_RESULT',str(cid)); return self.send_json({'ok':True})
        if path.startswith('/api/webhook/'):
            self.agent_ok()
            source=path.split('/')[-1]
            log_webhook_event(source,data.get('type','generic'),data,'Received',severity=data.get('severity',''),title=data.get('title','Webhook Event'),message=data.get('message',''),integration_name='Webhook Receiver',endpoint=path,actor='WEBHOOK')
            if data.get('severity') in ('High','Critical','Emergency'):
                execq('INSERT INTO alerts(source,severity,title,message,status,created,clearance_required) VALUES(?,?,?,?,?,?,?)',(source,data.get('severity'),data.get('title','Webhook Alert'),json.dumps(data),'Open',now(),'Red'))
            audit('WEBHOOK',source,json.dumps(data)[:500])
            return self.send_json({'ok':True})
        if path=='/api/integrations/event':
            actor='INTEGRATION'
            try:
                u=self.user(); actor=u.get('email','SYSTEM')
            except PermissionError:
                self.agent_ok()
            source=data.get('source') or data.get('integration_name') or 'Integration'
            event_type=data.get('type') or data.get('event_type') or 'integration_event'
            log_webhook_event(source,event_type,data,data.get('status','Received'),severity=data.get('severity',''),title=data.get('title','Integration Event'),message=data.get('message',''),integration_id=int(data.get('integration_id',0) or 0),integration_name=data.get('integration_name',''),endpoint='/api/integrations/event',actor=actor)
            if data.get('severity') in ('High','Critical','Emergency'):
                execq('INSERT INTO alerts(source,severity,title,message,status,created,clearance_required) VALUES(?,?,?,?,?,?,?)',(source,data.get('severity'),data.get('title','Integration Alert'),json.dumps(data),'Open',now(),data.get('clearance_required','Red')))
            invalidate_runtime_caches()
            return self.send_json({'ok':True,'message':'Integration event recorded'})

        if path=='/api/login':
            email=str(data.get('email','')).strip()
            password=data.get('password','')
            u=q('SELECT * FROM users WHERE email=?',(email,),one=True)
            remote=self.client_address[0] if getattr(self,'client_address',None) else ''
            max_fail=int(os.environ.get('DPN_LOGIN_MAX_FAILURES','5'))
            lock_minutes=int(os.environ.get('DPN_LOGIN_LOCK_MINUTES','15'))
            if u:
                locked_until=str(u.get('locked_until') or '')
                if locked_until:
                    try:
                        if datetime.datetime.strptime(locked_until,'%Y-%m-%d %H:%M:%S') > datetime.datetime.now():
                            audit(email,'LOGIN_LOCKED',f'Blocked login attempt from {remote}; locked until {locked_until}', entity_type='USER', entity_id=u.get('id'), event_type='LOGIN_LOCKED')
                            return self.send_json({'error':f'Account locked until {locked_until}'},423)
                    except Exception:
                        pass
            if not u or not verify_pw(u.get('password_hash',''), password):
                if u:
                    fails=int(u.get('login_failed_count') or 0)+1
                    locked=''
                    if fails>=max_fail:
                        locked=(datetime.datetime.now()+datetime.timedelta(minutes=lock_minutes)).strftime('%Y-%m-%d %H:%M:%S')
                    execq('UPDATE users SET login_failed_count=?, last_failed_login=?, locked_until=? WHERE id=?',(fails,now(),locked,u['id']))
                    audit(email,'LOGIN_FAILED',f'Failed login {fails}/{max_fail} from {remote}'+(f'; locked until {locked}' if locked else ''), entity_type='USER', entity_id=u.get('id'), event_type='LOGIN_FAILED')
                    if locked:
                        return self.send_json({'error':f'Too many failed login attempts. Account locked until {locked}.'},423)
                else:
                    audit(email or 'UNKNOWN','LOGIN_FAILED',f'Failed login for unknown account from {remote}', entity_type='USER', entity_id=email, event_type='LOGIN_FAILED')
                return self.send_json({'error':'Invalid login'},401)
            token=make_token()
            execq('UPDATE users SET token=?, login_failed_count=0, locked_until=?, last_login=? WHERE id=?',(token,'',now(),u['id']))
            audit(u['email'],'LOGIN_SUCCESS',f'Successful login from {remote}', entity_type='USER', entity_id=u.get('id'), event_type='LOGIN_SUCCESS')
            return self.send_json({'token':token,'user':{k:u[k] for k in ['id','name','role','clearance','email','extension','is_ceo'] if k in u}})
        if path=='/api/monitor/check':
            u=self.user(); results=[]
            for s in q('SELECT * FROM servers'):
                ok,lat=tcp_check(s['host'],s['port']); status='Online' if ok else 'Offline / Unreachable'
                execq('UPDATE servers SET status=?, latency_ms=?, last_check=? WHERE id=?',(status,lat,now(),s['id']))
                if not ok: execq('INSERT INTO alerts(source,severity,title,message,status,created,clearance_required) VALUES(?,?,?,?,?,?,?)',(s['name'],'High','Server unreachable',f'{s["host"]}:{s["port"]} did not respond','Open',now(),s.get('clearance_required','Red')))
                results.append({'name':s['name'],'host':s['host'],'port':s['port'],'status':status,'latency_ms':lat})
            audit(u['email'],'MONITOR_CHECK',f'Checked {len(results)} servers'); return self.send_json(results)
        if path=='/api/ceo/lockdown':
            u=self.user(True)
            # CEO Lockdown is the full DPN emergency containment action.
            # 1) Lock every managed door.
            # 2) Queue WAN isolation for Gateway/Router/Firewall systems.
            # 3) Queue internal network isolation for Servers/PCs/Workstations/VMs.
            # Commands are executed only by the matching monitored-system client/agent.
            execq('UPDATE doors SET state="Locked", last_event=?',(f'{now()} CEO ERT LOCKDOWN - ALL DOORS LOCKED',))
            wan_types=('gateway','router','firewall')
            internal_types=('server','pc','workstation','laptop','virtual machine','vm')
            systems=q('SELECT * FROM servers')
            queued=[]
            for srv in systems:
                st=str(srv.get('system_type') or srv.get('role') or '').strip().lower()
                role=str(srv.get('role') or '').lower()
                name=str(srv.get('name') or '').lower()
                aid=srv.get('agent_id') or srv.get('name')
                if not aid:
                    continue
                cmd=None
                if st in wan_types or any(x in role or x in name for x in ('gateway','router','firewall','wan')):
                    cmd='isolate_wan'
                elif st in internal_types or any(x in role or x in name for x in ('server','workstation','pc','vm','laptop')):
                    cmd='isolate_network'
                if cmd:
                    cid=execq('INSERT INTO agent_commands(agent_id,server_id,command,status,issued_by,created) VALUES(?,?,?,?,?,?)',(aid,srv['id'],cmd,'Pending',u['email'],now()))
                    status='WAN Isolation Pending' if cmd=='isolate_wan' else 'Network Isolation Pending'
                    execq('UPDATE servers SET power_state=?, status=? WHERE id=?',(status,cmd+' queued by CEO Lockdown',srv['id']))
                    queued.append({'server':srv.get('name'),'type':srv.get('system_type'),'agent_id':aid,'command':cmd,'command_id':cid})
            msg=f'CEO Lockdown activated: all doors locked; {len(queued)} network isolation command(s) queued.'
            execq('INSERT INTO alerts(source,severity,title,message,status,created,clearance_required) VALUES(?,?,?,?,?,?,?)',('CEO Command','Critical','CEO Full Network Lockdown',msg,'Open',now(),'Purple'))
            audit(u['email'],'CEO_LOCKDOWN_FULL_NETWORK_ISOLATION',json.dumps(queued)[:900] if queued else 'Doors locked; no network agents configured')
            return self.send_json({'ok':True,'queued':queued,'message':msg})
        if path=='/api/ceo/code-purple':
            u=self.user(True)
            targets=q('SELECT * FROM servers WHERE lower(system_type) IN ("gateway","router") OR lower(role) LIKE ? OR lower(name) LIKE ? OR lower(notes) LIKE ?',('%gateway%','%gateway%','%wan%'))
            if not targets:
                targets=q('SELECT * FROM servers WHERE lower(system_type)="router" OR lower(role) LIKE ? OR lower(name) LIKE ? OR lower(notes) LIKE ?',('%router%','%router%','%isp%'))
            queued=[]
            for srv in targets:
                aid=srv.get('agent_id') or srv.get('name')
                cid=execq('INSERT INTO agent_commands(agent_id,server_id,command,status,issued_by,created) VALUES(?,?,?,?,?,?)',(aid,srv['id'],'isolate_wan','Pending',u['email'],now()))
                execq('UPDATE servers SET power_state=?, status=? WHERE id=?',('WAN Isolation Pending','ISP/WAN isolation queued',srv['id']))
                queued.append({'server':srv.get('name'),'agent_id':aid,'command_id':cid})
            msg='Code Purple ISP/WAN isolation queued for '+str(len(queued))+' gateway/router system(s).' if queued else 'Code Purple logged, but no gateway/router server is configured. Add a monitored server with role Gateway or Router to execute WAN isolation.'
            execq('INSERT INTO alerts(source,severity,title,message,status,created,clearance_required) VALUES(?,?,?,?,?,?,?)',('CEO Command','Critical','ERT Code Purple ISP/WAN Isolation',msg,'Open',now(),'Purple'))
            audit(u['email'],'CEO_CODE_PURPLE_WAN_ISOLATION',json.dumps(queued)[:500] if queued else 'No gateway/router target configured')
            return self.send_json({'ok':True,'queued':queued,'message':msg})
        if path.startswith('/api/ceo/revoke/'):
            u=self.user(True); uid=int(path.rsplit('/',1)[1]); execq('UPDATE users SET status="Revoked", token=NULL WHERE id=?',(uid,)); audit(u['email'],'CEO_REVOKE',f'User #{uid} revoked'); return self.send_json({'ok':True})
        if path=='/api/rfid/scan':
            actor='DASHBOARD'
            try:
                u=self.user(); actor=u['email']
            except PermissionError:
                self.agent_ok(); u={'email':'RFID_CONTROLLER'}; actor='RFID_CONTROLLER'
            card=q('SELECT * FROM rfid_cards WHERE card_uid=?',(data.get('card_uid',''),),one=True); door=q('SELECT * FROM doors WHERE id=?',(int(data.get('door_id',0)),),one=True)
            if not door: return self.send_json({'error':'Door not found'},404)
            allowed=False; reason='Card not found'
            if card and card['status']=='Active':
                rule=q('SELECT * FROM rfid_access WHERE card_uid=? AND door_id=?',(card['card_uid'],door['id']),one=True)
                if rule:
                    allowed=bool(rule.get('allow')); reason='Explicit door access granted' if allowed else 'Explicit door access denied'
                else:
                    allowed=CLEARANCE_RANK.get(card['clearance'],0) >= CLEARANCE_RANK.get(door['clearance_required'],99); reason='Access granted by clearance' if allowed else 'Insufficient clearance'
            auto_due=''
            if allowed and int(door.get('auto_lock_enabled',1) or 0):
                auto_due=(datetime.datetime.now()+datetime.timedelta(seconds=max(1,int(door.get('auto_lock_seconds',5) or 5)))).strftime('%Y-%m-%d %H:%M:%S')
            execq('UPDATE doors SET last_event=?, state=?, status="Online", last_seen=?, auto_lock_due=? WHERE id=?',(f'{now()} {data.get("card_uid","")}: {reason}','Unlocked' if allowed else door['state'],now(),auto_due,door['id']))
            log_door_event(door, card_uid=data.get('card_uid',''), method='RFID', event_action='unlock' if allowed else 'denied', command='rfid_scan', decision='Granted' if allowed else 'Denied', reason=reason, actor_user={'email':actor}, source='RFID Controller', payload={'auto_lock_due':auto_due,'controller_payload':data})
            execq('INSERT INTO alerts(source,severity,title,message,status,created,clearance_required) VALUES(?,?,?,?,?,?,?)',(door['name'],'Low' if allowed else 'High','RFID Access Event',reason,'Closed' if allowed else 'Open',now(),door['clearance_required']))
            audit(u['email'],'RFID_SCAN',f'{data.get("card_uid","")} at {door["name"]}: {reason}'); return self.send_json({'allowed':allowed,'reason':reason,'door':door['name']})

        if path.startswith('/api/servers/') and path.endswith('/config'):
            u=self.user(True); server_id=int(path.split('/')[3])
            fields=['host','port','agent_id','monitor_protocol','monitor_endpoint','api_key','check_interval','cpu_warn','ram_warn','disk_warn','live_enabled','system_type','hostname','mac_address','operating_system','location','owner','parent_device','notes']
            old=q('SELECT * FROM servers WHERE id=?',(server_id,),one=True) or {}
            vals=[data.get(f, old.get(f,'')) for f in fields]
            for idx in [1,6,7,8,9,10]:
                try: vals[idx]=int(vals[idx] or 0)
                except Exception: vals[idx]=0
            execq('UPDATE servers SET host=?,port=?,agent_id=?,monitor_protocol=?,monitor_endpoint=?,api_key=?,check_interval=?,cpu_warn=?,ram_warn=?,disk_warn=?,live_enabled=?,system_type=?,hostname=?,mac_address=?,operating_system=?,location=?,owner=?,parent_device=?,notes=? WHERE id=?',(*vals,server_id))
            audit(u['email'],'SERVER_CONFIG',str(server_id)); return self.send_json({'ok':True})
        if path.startswith('/api/cctv/') and path.endswith('/command'):
            u=self.user(True); cam_id=int(path.split('/')[3]); cmd=data.get('command','snapshot')
            cam=q('SELECT * FROM cctv_cameras WHERE id=?',(cam_id,),one=True)
            if not cam: return self.send_json({'error':'Camera not found'},404)
            event_msg='CCTV command queued/executed: '+cmd
            new_status=None; new_recording=None; new_motion=None
            if cmd in ('record_on','record_start','start_recording'):
                new_recording='Enabled'; event_msg='Recording enabled / start command sent'
            elif cmd in ('record_off','record_stop','stop_recording'):
                new_recording='Disabled'; event_msg='Recording disabled / stop command sent'
            elif cmd=='disable':
                new_status='Disabled'; new_recording='Disabled'; event_msg='Camera disabled in ECS'
            elif cmd=='enable':
                new_status='Offline'; event_msg='Camera enabled; waiting for live heartbeat'
            elif cmd=='snapshot':
                event_msg='Snapshot command sent to camera/NVR'
            elif str(cmd).startswith('ptz_'):
                event_msg='PTZ command sent: '+cmd
            if new_status is not None or new_recording is not None or new_motion is not None:
                execq('UPDATE cctv_cameras SET status=COALESCE(?,status), recording=COALESCE(?,recording), motion_status=COALESCE(?,motion_status), last_command=?, last_event=? WHERE id=?',(new_status,new_recording,new_motion,cmd,now()+' '+event_msg,cam_id))
            else:
                execq('UPDATE cctv_cameras SET last_command=?, last_event=? WHERE id=?',(cmd,now()+' '+event_msg,cam_id))
            token=secrets.token_urlsafe(16)
            file_name=data.get('file_name','') or (f'camera_{cam_id}_{cmd}_{int(time.time())}.json' if cmd in ('snapshot','record_on','record_start') else '')
            execq('INSERT INTO cctv_events(camera_id,event_type,severity,message,clip_url,status,created,download_token,file_name,data_base64) VALUES(?,?,?,?,?,?,?,?,?,?)',(cam_id,cmd,'Medium',event_msg,data.get('clip_url',''),'Closed',now(),token,file_name,encrypt_text(data.get('data_base64','')) if data.get('data_base64') else ''))
            dispatched=False; dispatch_error=''
            endpoint=(cam.get('base_url') or '').rstrip('/')
            if endpoint:
                try:
                    import urllib.request
                    payload=json.dumps({'camera_id':cam_id,'command':cmd,'channel':cam.get('nvr_channel',''),'api_key':cam.get('api_key','')}).encode()
                    req=urllib.request.Request(endpoint+'/command',data=payload,headers={'Content-Type':'application/json','X-DPN-Agent-Key':cam.get('api_key','') or AGENT_API_KEY},method='POST')
                    urllib.request.urlopen(req,timeout=2).read(1024)
                    dispatched=True
                except Exception as e:
                    dispatch_error=str(e)[:250]
            audit(u['email'],'CCTV_COMMAND',f'Camera #{cam_id} {cmd}; dispatched={dispatched}; {dispatch_error}', entity_type='CCTV', entity_id=str(cam_id))
            invalidate_runtime_caches()
            return self.send_json({'ok':True,'command':cmd,'camera_id':cam_id,'dispatched':dispatched,'dispatch_error':dispatch_error,'message':event_msg})
        if path=='/api/cctv/event':
            try: u=self.user(); actor=u['email']
            except PermissionError: self.agent_ok(); actor='CCTV_SYSTEM'
            cam_id=int(data.get('camera_id',0) or 0); sev=data.get('severity','Medium')
            token=secrets.token_urlsafe(16)
            event_id=execq('INSERT INTO cctv_events(camera_id,event_type,severity,message,clip_url,status,created,download_token,file_name,data_base64) VALUES(?,?,?,?,?,?,?,?,?,?)',(cam_id,data.get('event_type','motion'),sev,data.get('message',''),data.get('clip_url',''),'Open',now(),token,data.get('file_name',''),encrypt_text(data.get('data_base64','')) if data.get('data_base64') else ''))
            execq('UPDATE cctv_cameras SET status="Online", motion_status=?, last_event=?, last_seen=? WHERE id=?',(data.get('event_type','motion'),now()+' '+data.get('message',''),now(),cam_id))
            if sev in ('High','Critical','Emergency'):
                execq('INSERT INTO alerts(source,severity,title,message,status,created,clearance_required) VALUES(?,?,?,?,?,?,?)',('CCTV',sev,'CCTV Event',json.dumps(data),'Open',now(),'Red'))
            audit(actor,'CCTV_EVENT',json.dumps(data)[:500], entity_type='CCTV', entity_id=str(cam_id))
            invalidate_runtime_caches(); return self.send_json({'ok':True,'event_id':event_id,'download_token':token})
        if path=='/api/servers/power_all':
            u=self.user(True); cmd=data.get('command','status')
            if cmd not in ('shutdown','restart','start','status','isolate_wan','restore_wan','isolate_network','restore_network'):
                return self.send_json({'error':'Invalid power command'},400)
            servers=q('SELECT * FROM servers ORDER BY id')
            queued=[]
            for srv in servers:
                aid=srv.get('agent_id') or srv.get('name')
                cid=execq('INSERT INTO agent_commands(agent_id,server_id,command,status,issued_by,created) VALUES(?,?,?,?,?,?)',(aid,srv.get('id'),cmd,'Pending',u['email'],now()))
                execq('UPDATE servers SET power_state=?, status=? WHERE id=?',('Command Pending: '+cmd,'Power command queued',srv.get('id')))
                queued.append({'server_id':srv.get('id'),'name':srv.get('name'),'command_id':cid})
            audit(u['email'],'SERVER_POWER_ALL',f'{cmd} queued for {len(queued)} server(s)', entity_type='SERVER', entity_id='all')
            invalidate_runtime_caches()
            return self.send_json({'ok':True,'command':cmd,'queued':len(queued),'items':queued,'message':f'{cmd} command queued for {len(queued)} server(s)'})

        if path.startswith('/api/servers/') and path.endswith('/power'):
            u=self.user(True); server_id=int(path.split('/')[3]); cmd=data.get('command','status')
            if cmd not in ('shutdown','restart','start','status','isolate_wan','restore_wan','isolate_network','restore_network'): return self.send_json({'error':'Invalid power command'},400)
            srv=q('SELECT * FROM servers WHERE id=?',(server_id,),one=True)
            if not srv: return self.send_json({'error':'Server not found'},404)
            aid=srv.get('agent_id') or srv.get('name')
            cid=execq('INSERT INTO agent_commands(agent_id,server_id,command,status,issued_by,created) VALUES(?,?,?,?,?,?)',(aid,server_id,cmd,'Pending',u['email'],now()))
            execq('UPDATE servers SET power_state=?, status=? WHERE id=?',('Command Pending: '+cmd,'Power command queued',server_id))
            audit(u['email'],'SERVER_POWER',f'{srv.get("name")} {cmd} command #{cid}')
            return self.send_json({'ok':True,'command_id':cid,'message':f'{cmd} command queued for {srv.get("name")}'})
        if path.startswith('/api/rfid/access'):
            u=self.user(True); i=execq('INSERT OR REPLACE INTO rfid_access(card_uid,door_id,allow,notes,created) VALUES(?,?,?,?,?)',(data.get('card_uid',''),int(data.get('door_id',0) or 0),int(data.get('allow',1)),data.get('notes',''),now())); audit(u['email'],'RFID_ACCESS_RULE',json.dumps(data)); return self.send_json({'id':i,'ok':True})
        if path.startswith('/api/emails/') and path.endswith('/read'):
            u=self.user(); eid=int(path.split('/')[3]); execq('UPDATE emails SET is_read=1 WHERE id=?',(eid,)); audit(u['email'],'EMAIL_READ',str(eid)); return self.send_json({'ok':True})
        if path.startswith('/api/doors/') and path.endswith('/command'):
            u=self.user(True); door_id=int(path.split('/')[3]); cmd=data.get('command','secure')
            door=q('SELECT * FROM doors WHERE id=?',(door_id,),one=True)
            if not door: return self.send_json({'error':'Door not found'},404)
            state={'lock':'Locked','unlock':'Unlocked','secure':'Secured'}.get(cmd,'Secured')
            auto_due=''
            if cmd=='unlock' and int(door.get('auto_lock_enabled',1) or 0):
                auto_seconds=max(1,int(door.get('auto_lock_seconds',5) or 5))
                auto_due=(datetime.datetime.now()+datetime.timedelta(seconds=auto_seconds)).strftime('%Y-%m-%d %H:%M:%S')
            execq('UPDATE doors SET state=?, last_command=?, auto_lock_due=?, last_event=? WHERE id=?',(state,cmd,auto_due,f'{now()} CEO command: {cmd}'+(f' | Auto-lock due {auto_due}' if auto_due else ''),door_id))
            log_door_event(door, method='Manual', event_action=cmd, command=cmd, decision=state, reason=f'Manual ECS door command: {cmd}', actor_user=u, source='ECS Manual Control', payload={'auto_lock_due':auto_due})
            dispatched=False; dispatch_error=''
            endpoint=(door.get('controller_url') or '').rstrip('/')
            if endpoint:
                try:
                    import urllib.request
                    payload=json.dumps({'door_id':door_id,'command':cmd,'state':state,'api_key':door.get('api_key','')}).encode()
                    req=urllib.request.Request(endpoint+'/command',data=payload,headers={'Content-Type':'application/json','X-DPN-Agent-Key':door.get('api_key','') or AGENT_API_KEY},method='POST')
                    urllib.request.urlopen(req,timeout=2).read(1024); dispatched=True
                except Exception as e: dispatch_error=str(e)[:250]
            audit(u['email'],'DOOR_COMMAND',f'Door #{door_id} {cmd}; dispatched={dispatched}; {dispatch_error}', entity_type='DOOR', entity_id=str(door_id))
            invalidate_runtime_caches()
            return self.send_json({'ok':True,'state':state,'auto_lock_due':auto_due,'dispatched':dispatched,'dispatch_error':dispatch_error})
        if path=='/api/email/send':
            u=self.user();
            if not can_access(u,'emails','send'): raise PermissionError('Email permission required')
            status='Queued/Logged'; sender=data.get('sender',u['email'])
            smtp_host=os.environ.get('DPN_SMTP_HOST')
            if smtp_host:
                msg=EmailMessage(); msg['From']=sender; msg['To']=data.get('recipient',''); msg['Subject']=data.get('subject',''); msg.set_content(data.get('body',''))
                with smtplib.SMTP(smtp_host,int(os.environ.get('DPN_SMTP_PORT','587'))) as s:
                    if os.environ.get('DPN_SMTP_TLS','1')=='1': s.starttls()
                    if os.environ.get('DPN_SMTP_USER'): s.login(os.environ['DPN_SMTP_USER'],os.environ.get('DPN_SMTP_PASS',''))
                    s.send_message(msg)
                status='Sent'
            thread_id=data.get('thread_id') or str(uuid.uuid4())
            eid=execq('INSERT INTO emails(sender,recipient,subject,body,status,created,clearance_required,folder,is_read,priority,thread_id,reply_to_id,forwarded_from_id,encrypted) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',(sender,data.get('recipient',''),data.get('subject',''),encrypt_text(data.get('body','')),status,now(),data.get('clearance_required','Purple'),'Sent',1,data.get('priority','Normal'),thread_id,int(data.get('reply_to_id',0) or 0),int(data.get('forwarded_from_id',0) or 0),1))
            # For local inbox testing, store an inbox copy when recipient is a known DPN user.
            if q('SELECT id FROM users WHERE email=?',(data.get('recipient',''),),one=True):
                inbox_id=execq('INSERT INTO emails(sender,recipient,subject,body,status,created,clearance_required,folder,is_read,priority,thread_id,reply_to_id,forwarded_from_id,encrypted) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',(sender,data.get('recipient',''),data.get('subject',''),encrypt_text(data.get('body','')),status,now(),data.get('clearance_required','Purple'),'Inbox',0,data.get('priority','Normal'),thread_id,int(data.get('reply_to_id',0) or 0),int(data.get('forwarded_from_id',0) or 0),1))
            else:
                inbox_id=None
            for a in data.get('attachments',[]) or []:
                fn=str(a.get('filename','attachment'))[:180]; mt=str(a.get('mime_type','application/octet-stream'))[:120]; b64=a.get('data_base64',''); size=int(a.get('size_bytes',0) or 0)
                execq('INSERT INTO email_attachments(email_id,filename,mime_type,size_bytes,data_base64,created,encrypted) VALUES(?,?,?,?,?,?,?)',(eid,fn,mt,size,encrypt_text(b64),now(),1))
                if inbox_id: execq('INSERT INTO email_attachments(email_id,filename,mime_type,size_bytes,data_base64,created,encrypted) VALUES(?,?,?,?,?,?,?)',(inbox_id,fn,mt,size,encrypt_text(b64),now(),1))
            audit(u['email'],'EMAIL_SEND',f'{data.get("recipient","")}: {status}; attachments={len(data.get("attachments",[]) or [])}'); return self.send_json({'status':status,'id':eid})
        if path.startswith('/api/inventory/') and path.endswith('/update'):
            u=self.user();
            if not can_access(u,'inventory','edit'): raise PermissionError('Inventory edit permission required')
            iid=int(path.split('/')[3]); fields=['asset_tag','name','category','serial','assigned_to','location','status','notes','clearance_required','quantity','purchase_date','warranty_date','vendor','section','asset_type','condition_state','criticality','cost','reorder_level','last_audit']
            old=q('SELECT * FROM inventory WHERE id=?',(iid,),one=True) or {}
            vals=[data.get(f, old.get(f,'')) for f in fields]
            vals[9]=int(vals[9] or 1); vals[18]=int(vals[18] or 0)
            execq('UPDATE inventory SET asset_tag=?,name=?,category=?,serial=?,assigned_to=?,location=?,status=?,notes=?,clearance_required=?,quantity=?,purchase_date=?,warranty_date=?,vendor=?,section=?,asset_type=?,condition_state=?,criticality=?,cost=?,reorder_level=?,last_audit=? WHERE id=?',(*vals,iid)); audit(u['email'],'UPDATE_INVENTORY',str(iid), entity_type='INVENTORY', entity_id=str(iid)); return self.send_json({'ok':True})

        if path=='/api/settings/profile':
            u=self.user()
            name=str(data.get('name',u.get('name',''))).strip()[:120]
            email=str(data.get('email',u.get('email',''))).strip()[:160]
            extension=str(data.get('extension',u.get('extension',''))).strip()[:40]
            rfid=str(data.get('rfid',u.get('rfid',''))).strip()[:120]
            if not name: return self.send_json({'error':'Name is required'},400)
            if not email or '@' not in email: return self.send_json({'error':'Valid company email is required'},400)
            existing=q('SELECT id FROM users WHERE lower(email)=lower(?) AND id != ?',(email,u['id']),one=True)
            if existing: return self.send_json({'error':'That email is already assigned to another user'},400)
            execq('UPDATE users SET name=?,email=?,extension=?,rfid=? WHERE id=?',(name,email,extension,rfid,u['id']))
            audit(email,'UPDATE_OWN_PROFILE',f'user #{u["id"]}', entity_type='USER', entity_id=str(u['id']))
            nu=q('SELECT * FROM users WHERE id=?',(u['id'],),one=True)
            return self.send_json({'ok':True,'user':{k:nu[k] for k in ['id','name','role','clearance','email','extension','rfid','is_ceo','permissions_json']}})
        if path=='/api/settings/password':
            u=self.user()
            current=str(data.get('current_password',''))
            new_pw=str(data.get('new_password',''))
            if not verify_pw(u.get('password_hash',''), current): return self.send_json({'error':'Current password is incorrect'},401)
            if len(new_pw) < 6: return self.send_json({'error':'New password must be at least 6 characters'},400)
            execq('UPDATE users SET password_hash=? WHERE id=?',(hash_pw(new_pw),u['id']))
            audit(u['email'],'CHANGE_OWN_PASSWORD',f'user #{u["id"]}', entity_type='USER', entity_id=str(u['id']))
            return self.send_json({'ok':True})
        if path.startswith('/api/company_document_folders/') and path.endswith('/clearance'):
            u=self.user(True)
            folder_id=int(path.split('/')[3])
            clearance=data.get('clearance_required') or data.get('clearance') or 'Green'
            recursive=int(data.get('recursive',1) or 0)
            allowed={'Green','Yellow','Red','Purple'}
            if clearance not in allowed: return self.send_json({'error':'Invalid clearance'},400)
            folder=q('SELECT * FROM company_document_folders WHERE id=? AND COALESCE(status,"Active")!="Deleted"',(folder_id,),one=True)
            if not folder: return self.send_json({'error':'Folder not found'},404)
            changed_folders=[folder_id]
            if recursive:
                pending=[folder_id]
                while pending:
                    pid=pending.pop(0)
                    children=q('SELECT id FROM company_document_folders WHERE parent_id=? AND COALESCE(status,"Active")!="Deleted"',(pid,))
                    for ch in children:
                        cid=int(ch.get('id'))
                        changed_folders.append(cid)
                        pending.append(cid)
            for fid in changed_folders:
                execq('UPDATE company_document_folders SET clearance_required=? WHERE id=?',(clearance,fid))
                execq('UPDATE company_documents SET clearance_required=? WHERE folder_id=? AND COALESCE(status,"Active")!="Deleted"',(clearance,fid))
            audit(u['email'],'DOCUMENT_FOLDER_CLEARANCE_CHANGE',f'{folder.get("path") or folder.get("name")} -> {clearance} recursive={bool(recursive)}', entity_type='DOCUMENT_FOLDER', entity_id=str(folder_id), clearance=clearance)
            return self.send_json({'ok':True,'clearance_required':clearance,'folders_updated':len(set(changed_folders))})

        if path.startswith('/api/company_documents/') and path.endswith('/clearance'):
            u=self.user(True)
            doc_id=int(path.split('/')[3])
            clearance=data.get('clearance_required') or data.get('clearance') or 'Green'
            allowed={'Green','Yellow','Red','Purple'}
            if clearance not in allowed: return self.send_json({'error':'Invalid clearance'},400)
            doc=q('SELECT * FROM company_documents WHERE id=? AND COALESCE(status,"Active")!="Deleted"',(doc_id,),one=True)
            if not doc: return self.send_json({'error':'Document not found'},404)
            execq('UPDATE company_documents SET clearance_required=? WHERE id=?',(clearance,doc_id))
            audit(u['email'],'DOCUMENT_CLEARANCE_CHANGE',f'{doc.get("title") or doc.get("filename")} -> {clearance}', entity_type='DOCUMENT', entity_id=str(doc_id), clearance=clearance)
            return self.send_json({'ok':True,'clearance_required':clearance})

        if path=='/api/company_document_folders':
            u=self.user()
            if not (u.get('is_ceo') or can_access(u,'company_documents','add')): raise PermissionError('Folder creation permission required')
            name=str(data.get('name','')).strip().strip('/\\')[:120]
            parent_id=int(data.get('parent_id',0) or 0)
            clearance=data.get('clearance_required','Green')
            if not name: return self.send_json({'error':'Folder name is required'},400)
            if parent_id:
                parent=q('SELECT * FROM company_document_folders WHERE id=? AND COALESCE(status,"Active")!="Deleted"',(parent_id,),one=True)
                if not parent: return self.send_json({'error':'Parent folder not found'},404)
                base=parent.get('path') or parent.get('name') or ''
                path_value=(base.rstrip('/')+'/'+name).strip('/')
            else:
                path_value=name
            fid=execq('INSERT INTO company_document_folders(name,parent_id,path,clearance_required,created_by,created_at,status) VALUES(?,?,?,?,?,?,?)',(name,parent_id,path_value,clearance,u.get('email',''),now(),'Active'))
            audit(u['email'],'DOCUMENT_FOLDER_CREATE',path_value, entity_type='DOCUMENT_FOLDER', entity_id=str(fid))
            return self.send_json({'id':fid,'path':path_value,'ok':True})

        if path=='/api/company_documents':
            u=self.user()
            if not (u.get('is_ceo') or can_access(u,'company_documents','add')): raise PermissionError('Document upload permission required')
            title=data.get('title') or data.get('filename') or 'Company Document'
            b64=data.get('data_base64','')
            folder_id=int(data.get('folder_id',0) or 0)
            folder_path=''
            if folder_id:
                folder=q('SELECT * FROM company_document_folders WHERE id=? AND COALESCE(status,"Active")!="Deleted"',(folder_id,),one=True)
                if not folder: return self.send_json({'error':'Selected folder not found'},404)
                folder_path=folder.get('path') or folder.get('name') or ''
            rel_path=str(data.get('path','') or data.get('relative_path','') or '').replace('\\','/').strip('/')[:600]
            if not rel_path:
                rel_path=((folder_path.rstrip('/') + '/') if folder_path else '') + str(data.get('filename','document.bin'))
            storage_name='doc_'+uuid.uuid4().hex
            doc_id=execq('''INSERT INTO company_documents(title,category,filename,mime_type,size_bytes,clearance_required,description,version,uploaded_by,uploaded_at,data_base64,encrypted,status,folder_id,path,storage_name,tags)
                            VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)''',
                (title,data.get('category','General'),data.get('filename','document.bin'),data.get('mime_type','application/octet-stream'),int(data.get('size_bytes',0) or 0),data.get('clearance_required','Green'),data.get('description',''),data.get('version','1.0'),u.get('email',''),now(),encrypt_text(b64),1,'Active',folder_id,rel_path,storage_name,data.get('tags','')))
            audit(u['email'],'DOCUMENT_UPLOAD',title, entity_type='DOCUMENT', entity_id=str(doc_id))
            return self.send_json({'id':doc_id,'ok':True})
        if path.startswith('/api/users/') and path.endswith('/permissions'):
            u=self.user(True); uid=int(path.split('/')[3]); execq('UPDATE users SET permissions_json=? WHERE id=?',(json.dumps(data.get('permissions',data)),uid)); audit(u['email'],'UPDATE_PERMISSIONS',str(uid)); return self.send_json({'ok':True})
        if path.startswith('/api/'):
            table=path.split('/')[2]
            if table=='servers': u=self.user(True); i=execq('INSERT INTO servers(name,host,port,role,status,last_check,clearance_required,agent_id,power_state,system_type,hostname,mac_address,operating_system,location,owner,parent_device,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',(data.get('name',''),data.get('host','127.0.0.1'),int(data.get('port',80) or 80),data.get('role','Server'),data.get('status','Unknown'),now(),data.get('clearance_required','Purple'),data.get('agent_id',''),data.get('power_state','Running'),data.get('system_type','Server'),data.get('hostname',''),data.get('mac_address',''),data.get('operating_system',''),data.get('location','Server Room'),data.get('owner','DPN Technology'),data.get('parent_device',''),data.get('notes',''))); audit(u['email'],'ADD_SERVER',data.get('name','')); return self.send_json({'id':i})
            if table=='doors':
                u=self.user(True)
                i=execq('INSERT INTO doors(name,controller_url,clearance_required,state,status,controller_type,protocol,vendor,api_key,heartbeat_key,auto_lock_enabled,auto_lock_seconds,control_mode,last_event) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',(data.get('name',''),data.get('controller_url',''),data.get('clearance_required','Red'),data.get('state','Locked'),data.get('status','Offline'),data.get('controller_type','Generic RFID Controller'),data.get('protocol','generic_http'),data.get('vendor',''),data.get('api_key',''),data.get('heartbeat_key',''),int(data.get('auto_lock_enabled',1) or 0),max(1,int(data.get('auto_lock_seconds',5) or 5)),data.get('control_mode','local_state_plus_webhook'),now()+' Door added; waiting for heartbeat'))
                audit(u['email'],'ADD_DOOR',data.get('name',''), entity_type='DOOR', entity_id=str(i)); invalidate_runtime_caches(); return self.send_json({'id':i})
            if table=='inventory':
                u=self.user()
                if not can_access(u,'inventory','add'): raise PermissionError('Inventory add permission required')
                i=execq('INSERT INTO inventory(asset_tag,name,category,serial,assigned_to,location,status,notes,clearance_required,quantity,purchase_date,warranty_date,vendor,section,asset_type,condition_state,criticality,cost,reorder_level,last_audit) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',(data.get('asset_tag',''),data.get('name',''),data.get('category','General'),data.get('serial',''),data.get('assigned_to',''),data.get('location',''),data.get('status','Operational'),data.get('notes',''),data.get('clearance_required','Yellow'),int(data.get('quantity',1) or 1),data.get('purchase_date',''),data.get('warranty_date',''),data.get('vendor',''),data.get('section','General'),data.get('asset_type','Equipment'),data.get('condition_state','Good'),data.get('criticality','Standard'),data.get('cost',''),int(data.get('reorder_level',0) or 0),data.get('last_audit',''))); audit(u['email'],'ADD_INVENTORY',data.get('asset_tag',''), entity_type='INVENTORY', entity_id=data.get('asset_tag','')); return self.send_json({'id':i})
            if table=='rfid_cards': u=self.user(True); i=execq('INSERT INTO rfid_cards(card_uid,assigned_user_id,clearance,status,issued) VALUES(?,?,?,?,?)',(data.get('card_uid',''),int(data.get('assigned_user_id',0) or 0),data.get('clearance','Green'),data.get('status','Active'),now())); audit(u['email'],'ISSUE_RFID',data.get('card_uid','')); return self.send_json({'id':i})
            if table=='users': u=self.user(True); i=execq('INSERT INTO users(name,role,clearance,email,extension,rfid,password_hash,status,is_ceo,permissions_json) VALUES(?,?,?,?,?,?,?,?,?,?)',(data.get('name',''),data.get('role',''),data.get('clearance','Green'),data.get('email',''),data.get('extension',''),data.get('rfid',''),hash_pw(data.get('password','changeme')),data.get('status','Active'),int(data.get('is_ceo',0) or 0),data.get('permissions_json','{}'))); audit(u['email'],'ADD_USER',data.get('email','')); return self.send_json({'id':i})
            if table=='cctv_cameras':
                u=self.user(True)
                i=execq('INSERT INTO cctv_cameras(name,location,stream_url,nvr_channel,status,recording,motion_status,clearance_required,notes,last_event,controller_type,protocol,vendor,base_url,api_key,heartbeat_key,recording_path,ptz_supported,download_enabled) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',(data.get('name',''),data.get('location',''),data.get('stream_url',''),data.get('nvr_channel',''),data.get('status','Offline'),data.get('recording','Disabled'),data.get('motion_status','Unknown'),data.get('clearance_required','Red'),data.get('notes',''),now()+' Camera added; waiting for heartbeat',data.get('controller_type','Generic NVR / IP Camera'),data.get('protocol','generic_http_rtsp'),data.get('vendor',''),data.get('base_url',''),data.get('api_key',''),data.get('heartbeat_key',''),data.get('recording_path',''),int(data.get('ptz_supported',0) or 0),int(data.get('download_enabled',1) or 0)))
                audit(u['email'],'ADD_CCTV',data.get('name',''), entity_type='CCTV', entity_id=str(i)); invalidate_runtime_caches(); return self.send_json({'id':i})
        return self.send_json({'error':'Not found'},404)
    def route_delete(self):
        path=urlparse(self.path).path
        if path.startswith('/api/'):
            parts=path.split('/'); table=parts[2]; item_id=int(parts[3]); u=self.user(True)
            if table=='company_document_folders':
                folder=q('SELECT * FROM company_document_folders WHERE id=?',(item_id,),one=True)
                execq('UPDATE company_document_folders SET status="Deleted" WHERE id=? OR parent_id=?',(item_id,item_id))
                execq('UPDATE company_documents SET status="Deleted" WHERE folder_id=?',(item_id,))
                audit(u['email'],'DOCUMENT_FOLDER_DELETE',folder.get('path','') if folder else f'folder #{item_id}', entity_type='DOCUMENT_FOLDER', entity_id=str(item_id)); return self.send_json({'ok':True})
            if table=='company_documents':
                execq('UPDATE company_documents SET status="Deleted" WHERE id=?',(item_id,)); audit(u['email'],'DOCUMENT_DELETE',f'company_documents #{item_id}', entity_type='DOCUMENT', entity_id=str(item_id)); return self.send_json({'ok':True})
            if table in TABLES and table!='audit_logs': execq(f'DELETE FROM {table} WHERE id=?',(item_id,)); audit(u['email'],'DELETE',f'{table} #{item_id}'); return self.send_json({'ok':True})
        return self.send_json({'error':'Not found'},404)
    def serve_file(self, path):
        path=os.path.abspath(path)
        if not path.startswith(os.path.abspath(FRONTEND)) or not os.path.exists(path): return self.send_json({'error':'File not found'},404)
        ctype=mimetypes.guess_type(path)[0] or 'application/octet-stream'; data=open(path,'rb').read(); self.send_response(200); self.send_header('Content-Type',ctype); self.send_header('Cache-Control','no-store, no-cache, must-revalidate' if os.path.splitext(os.path.basename(path))[1].lower() in ('.js','.css','.html') else 'public, max-age=86400'); self.send_header('Content-Length',str(len(data))); self.end_headers(); self.wfile.write(data)

if __name__=='__main__':
    init_db()
    changed=encrypt_existing_sensitive_data()
    if changed:
        print(f'V18 encryption migration secured {changed} field values')
    host=os.environ.get('HOST','0.0.0.0')
    port=int(os.environ.get('PORT','8080'))
    print('DPN ECS Enterprise v18.41 Door/Webhook Event Feeds')
    print(f'Server bind address: {host}:{port}')
    print(f'Open on this machine: http://localhost:{port}')
    try:
        lan_ip = socket.gethostbyname(socket.gethostname())
        print(f'Open from another computer on LAN: http://{lan_ip}:{port}')
    except Exception:
        print('LAN URL: check ipconfig, then open http://YOUR-IP:%s' % port)
    print('Note: 0.0.0.0 means listen on all interfaces; do not type 0.0.0.0 in the browser.')
    print(f'SQL database: {DB_PATH}')
    print(f'Data directory: {DATA_DIR}')
    ThreadingHTTPServer((host,port),Handler).serve_forever()
