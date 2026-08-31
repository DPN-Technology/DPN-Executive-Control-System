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

# Canonical secure startup validates and injects this before server.py is imported.
old_coo = "hash_pw('changeme'),'Active',0))"
new_coo = "hash_pw(os.environ['DPN_COO_BOOT_CODE']),'Active',0))"
if old_coo in server:
    server = server.replace(old_coo, new_coo, 1)

server_path.write_text(server, encoding='utf-8')

backend_path = root / 'backend' / 'main.py'
backend = backend_path.read_text(encoding='utf-8')
if 'DPN_LEGACY_BACKEND_RETIRED = True' not in backend:
    anchor = "from email.message import EmailMessage\n"
    if anchor not in backend:
        raise SystemExit('Could not locate backend import anchor')
    guard = (
        anchor
        + "\nDPN_LEGACY_BACKEND_RETIRED = True\n"
        + "if DPN_LEGACY_BACKEND_RETIRED:\n"
        + "    raise RuntimeError('Legacy FastAPI backend is retired for security. Use secure_start.py / server_secure.py as the canonical ECS runtime.')\n"
    )
    backend = backend.replace(anchor, guard, 1)
backend_path.write_text(backend, encoding='utf-8')
