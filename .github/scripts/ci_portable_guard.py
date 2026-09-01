from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

SENSITIVE = re.compile(
    r"(^|/)\.env$|"
    r"(^|/)(vault|master)[^/]*\.key$|"
    r"(^|/)FIRST_RUN_LOGIN\.txt$|"
    r"(^|/)data/.*\.(sqlite|sqlite3|db|enc)$|"
    r"(^|/)backups/|"
    r"(^|/)runtime_logs/|"
    r"(^|/)install_logs/",
    re.IGNORECASE,
)


def run(*args: str) -> str:
    result = subprocess.run(
        args,
        cwd=ROOT,
        check=True,
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    return result.stdout


def tracked_files() -> list[str]:
    return [line.strip().replace("\\", "/") for line in run("git", "ls-files").splitlines() if line.strip()]


def reject_runtime_state() -> None:
    bad = sorted(path for path in tracked_files() if SENSITIVE.search(path))
    if bad:
        raise SystemExit("Sensitive/runtime files must not be tracked:\n" + "\n".join(bad))


def verify_retired_entrypoints() -> None:
    server = (ROOT / "server.py").read_text(encoding="utf-8")
    backend = (ROOT / "backend" / "main.py").read_text(encoding="utf-8")
    required = (
        (server, "Direct server.py startup is disabled", "server.py retirement marker"),
        (backend, "DPN_LEGACY_BACKEND_RETIRED = True", "legacy backend retirement flag"),
        (backend, "Legacy FastAPI backend is retired", "legacy backend retirement message"),
    )
    missing = [label for text, marker, label in required if marker not in text]
    if missing:
        raise SystemExit("Missing retired-entrypoint protections: " + ", ".join(missing))


def verify_frontend_javascript() -> None:
    files = sorted(path for path in (ROOT / "frontend").glob("*.js") if path.is_file())
    if not files:
        raise SystemExit("No frontend JavaScript files found for syntax validation")
    for path in files:
        subprocess.run(["node", "--check", str(path)], cwd=ROOT, check=True)


def main() -> int:
    reject_runtime_state()
    verify_retired_entrypoints()
    verify_frontend_javascript()
    print(f"ECS portable CI guard passed on {sys.platform}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
