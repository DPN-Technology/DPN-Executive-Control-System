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

# New users must never inherit a repository-known password.
server = server.replace(
    "hash_pw(data.get('password','changeme'))",
    "hash_pw(data['password'])",
)

for forbidden in (
    "os.environ.get('DPN_CEO_BOOT_CODE', 'admin')",
    "os.environ.get('DPN_AGENT_API_KEY','DPN-AGENT-CHANGE-ME')",
    "hash_pw(data.get('password','changeme'))",
    "hash_pw('changeme')",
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
