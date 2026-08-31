import os
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ENV_FILE = ROOT / '.env'

KNOWN_WEAK = {
    'admin', 'changeme', 'change-me', 'password', 'password123',
    'dpn-agent-change-me', 'change-this-agent-key',
    'change-this-first-boot-password', 'change-this-coo-first-boot-password'
}


def _read_dotenv(path=None):
    """Read the current authoritative dotenv path at call time.

    Resolving ENV_FILE inside the function avoids binding a stale path into a
    default argument and keeps tests/deployment overrides deterministic.
    """
    path = ENV_FILE if path is None else Path(path)
    values = {}
    if not path.exists():
        return values
    for raw in path.read_text(encoding='utf-8', errors='ignore').splitlines():
        line = raw.strip()
        if not line or line.startswith('#') or '=' not in line:
            continue
        key, value = line.split('=', 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key:
            values[key] = value
    return values


def _effective_security_env():
    """Build one authoritative security environment before importing the ECS runtime."""
    local = _read_dotenv()
    effective = dict(os.environ)
    for key, value in local.items():
        if key not in effective:
            effective[key] = value
    return effective, local


def _is_weak(value, minimum):
    value = str(value or '').strip()
    if len(value) < minimum:
        return True
    return value.lower() in KNOWN_WEAK


def validate_security_env():
    effective, local = _effective_security_env()
    boot = effective.get('DPN_CEO_BOOT_CODE', '')
    coo_boot = effective.get('DPN_COO_BOOT_CODE', '')
    agent = effective.get('DPN_AGENT_API_KEY', '')
    errors = []

    if _is_weak(boot, 12):
        errors.append('DPN_CEO_BOOT_CODE must be explicitly set to a strong value of at least 12 characters.')
    if _is_weak(coo_boot, 12):
        errors.append('DPN_COO_BOOT_CODE must be explicitly set to a strong value of at least 12 characters.')
    if _is_weak(agent, 24):
        errors.append('DPN_AGENT_API_KEY must be explicitly set to a strong value of at least 24 characters.')

    for key in ('DPN_CEO_BOOT_CODE', 'DPN_COO_BOOT_CODE', 'DPN_AGENT_API_KEY'):
        process_value = os.environ.get(key)
        file_value = local.get(key)
        if process_value and file_value and process_value != file_value:
            errors.append(f'{key} differs between the process environment and .env. Keep one authoritative value.')

    if errors:
        raise SystemExit('DPN ECS secure startup blocked:\n- ' + '\n- '.join(errors) +
                         '\nCopy .env.example to .env and replace every CHANGE-THIS value before starting ECS.')

    os.environ['DPN_CEO_BOOT_CODE'] = boot
    os.environ['DPN_COO_BOOT_CODE'] = coo_boot
    os.environ['DPN_AGENT_API_KEY'] = agent
    return True


def main():
    validate_security_env()
    runpy.run_path(str(ROOT / 'server_secure.py'), run_name='__main__')


if __name__ == '__main__':
    main()
