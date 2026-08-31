from pathlib import Path
import re

root = Path(__file__).resolve().parents[2]

server_path = root / 'server.py'
server = server_path.read_text(encoding='utf-8')

# Retire direct legacy startup if the old entrypoint still exists.
pattern = re.compile(r"(?ms)^if __name__\s*==\s*['\"]__main__['\"]:\s*\n(?:[ \t]+.*\n?)+\Z")
match = pattern.search(server)
if match and 'Direct server.py startup is disabled' not in match.group(0):
    replacement = "if __name__ == '__main__':\n    raise SystemExit('Direct server.py startup is disabled for security. Start ECS with secure_start.py, run.bat, run.sh, or the documented container entrypoint.')\n"
    server = server[:match.start()] + replacement

# secure_start.py is the sole security configuration loader. Remove the obsolete
# late .env loader from server.py so no security setting can be evaluated before
# dotenv processing in a parallel configuration path.
env_loader_pattern = re.compile(
    r"\n# ---- DPN v18\.8 ENV FORCE LOADER ----\n"
    r"def _load_local_env\(\):.*?"
    r"# ---- END DPN v18\.8 ENV FORCE LOADER ----\n",
    re.DOTALL,
)
server = env_loader_pattern.sub('\n', server, count=1)

# Canonical secure startup validates and injects these values before server.py is imported.
server = server.replace(
    "CEO_BOOT_CODE = os.environ.get('DPN_CEO_BOOT_CODE', 'admin')",
    "CEO_BOOT_CODE = os.environ['DPN_CEO_BOOT_CODE']",
)
server = server.replace(
    "AGENT_API_KEY=os.environ.get('DPN_AGENT_API_KEY','DPN-AGENT-CHANGE-ME')",
    "AGENT_API_KEY=os.environ['DPN_AGENT_API_KEY']",
)

# COO bootstrap must be explicit and validated by secure_start.py.
server = server.replace(
    "hash_pw('changeme'),'Active',0))",
    "hash_pw(os.environ['DPN_COO_BOOT_CODE']),'Active',0))",
    1,
)

# New users must receive an explicit non-trivial password. Never inherit a
# repository-known fallback and reject weak values at the API boundary.
legacy_user_create = "if table=='users': u=self.user(True); i=execq('INSERT INTO users(name,role,clearance,email,extension,rfid,password_hash,status,is_ceo,permissions_json) VALUES(?,?,?,?,?,?,?,?,?,?)',(data.get('name',''),data.get('role',''),data.get('clearance','Green'),data.get('email',''),data.get('extension',''),data.get('rfid',''),hash_pw(data.get('password','changeme')),data.get('status','Active'),int(data.get('is_ceo',0) or 0),data.get('permissions_json','{}'))); audit(u['email'],'ADD_USER',data.get('email','')); return self.send_json({'id':i})"
hardened_user_create = """if table=='users':
                u=self.user(True)
                password=str(data.get('password') or '')
                if len(password) < 12 or password.lower() in {'admin','changeme','change-me','password','password123'}:
                    return self.send_json({'error':'A strong explicit password of at least 12 characters is required'},400)
                i=execq('INSERT INTO users(name,role,clearance,email,extension,rfid,password_hash,status,is_ceo,permissions_json) VALUES(?,?,?,?,?,?,?,?,?,?)',(data.get('name',''),data.get('role',''),data.get('clearance','Green'),data.get('email',''),data.get('extension',''),data.get('rfid',''),hash_pw(password),data.get('status','Active'),int(data.get('is_ceo',0) or 0),data.get('permissions_json','{}')))
                audit(u['email'],'ADD_USER',data.get('email',''))
                return self.send_json({'id':i})"""
if legacy_user_create in server:
    server = server.replace(legacy_user_create, hardened_user_create, 1)
else:
    server = server.replace(
        "if table=='users': u=self.user(True); i=execq('INSERT INTO users(name,role,clearance,email,extension,rfid,password_hash,status,is_ceo,permissions_json) VALUES(?,?,?,?,?,?,?,?,?,?)',(data.get('name',''),data.get('role',''),data.get('clearance','Green'),data.get('email',''),data.get('extension',''),data.get('rfid',''),hash_pw(data['password']),data.get('status','Active'),int(data.get('is_ceo',0) or 0),data.get('permissions_json','{}'))); audit(u['email'],'ADD_USER',data.get('email','')); return self.send_json({'id':i})",
        hardened_user_create,
        1,
    )

for forbidden in (
    "os.environ.get('DPN_CEO_BOOT_CODE', 'admin')",
    "os.environ.get('DPN_AGENT_API_KEY','DPN-AGENT-CHANGE-ME')",
    "hash_pw(data.get('password','changeme'))",
    "hash_pw(data['password'])",
    "hash_pw('changeme')",
    'DPN v18.8 ENV FORCE LOADER',
):
    if forbidden in server:
        raise SystemExit(f'Hardening failed; insecure server.py pattern remains: {forbidden}')

server_path.write_text(server, encoding='utf-8')

# The FastAPI backend is retired. Keep only a non-runnable tombstone so insecure
# SHA-256 password hashing, wildcard credentialed CORS, generic authenticated table
# reads, and bootstrap defaults cannot survive as an alternate deployment path.
backend_path = root / 'backend' / 'main.py'
backend_path.write_text(
    '"""Retired DPN ECS FastAPI backend.\n\n'
    'The canonical runtime is secure_start.py -> server_secure.py. This module is\n'
    'intentionally non-runnable so obsolete authentication/CORS/bootstrap code\n'
    'cannot be used as an alternate ECS deployment path.\n'
    '"""\n\n'
    'DPN_LEGACY_BACKEND_RETIRED = True\n\n'
    "raise RuntimeError('Legacy FastAPI backend is retired for security. Use secure_start.py / server_secure.py as the canonical ECS runtime.')\n",
    encoding='utf-8',
)
