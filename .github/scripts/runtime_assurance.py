from __future__ import annotations

import json
import os
import secrets
import shutil
import signal
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PORT = int(os.environ.get("DPN_ASSURANCE_PORT", "18080"))
BASE_URL = f"http://127.0.0.1:{PORT}"


def request(method: str, path: str, payload=None, token: str = "") -> tuple[int, dict | str]:
    data = None
    headers = {"Accept": "application/json"}
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(BASE_URL + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=5) as res:
            raw = res.read().decode("utf-8", "replace")
            try:
                return res.status, json.loads(raw)
            except json.JSONDecodeError:
                return res.status, raw
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8", "replace")
        try:
            return exc.code, json.loads(raw)
        except json.JSONDecodeError:
            return exc.code, raw


def wait_ready(proc: subprocess.Popen, timeout: float = 25.0) -> dict:
    deadline = time.time() + timeout
    last = ""
    while time.time() < deadline:
        if proc.poll() is not None:
            output = proc.stdout.read() if proc.stdout else ""
            raise RuntimeError(f"ECS exited during startup with code {proc.returncode}: {output[-3000:]}")
        try:
            status, body = request("GET", "/api/health")
            if status == 200 and isinstance(body, dict) and body.get("ok") is True:
                return body
            last = f"{status}: {body}"
        except Exception as exc:  # noqa: BLE001
            last = str(exc)
        time.sleep(0.25)
    raise RuntimeError(f"ECS did not become ready: {last}")


def start_server(env: dict[str, str]) -> subprocess.Popen:
    return subprocess.Popen(
        [sys.executable, "secure_start.py"],
        cwd=ROOT,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )


def stop_server(proc: subprocess.Popen) -> None:
    if proc.poll() is not None:
        return
    proc.send_signal(signal.SIGTERM)
    try:
        proc.wait(timeout=10)
    except subprocess.TimeoutExpired:
        proc.kill()
        proc.wait(timeout=5)


def login(password: str) -> str:
    status, body = request(
        "POST",
        "/api/login",
        {"email": "ceo@dpntechnology.com", "password": password},
    )
    if status != 200 or not isinstance(body, dict) or not body.get("token"):
        raise RuntimeError(f"CEO login failed: {status}: {body}")
    return str(body["token"])


def assert_corrupt_db_fails_closed(env: dict[str, str], db_path: Path) -> None:
    backup = db_path.with_suffix(".phase3-backup")
    shutil.copy2(db_path, backup)
    try:
        db_path.write_bytes(b"DPN-PHASE3-CORRUPTED-SQLITE\x00\x01\x02")
        probe = subprocess.run(
            [sys.executable, "-c", "import secure_start; secure_start.validate_security_env(); import server_secure; server_secure.legacy.init_db()"],
            cwd=ROOT,
            env=env,
            capture_output=True,
            text=True,
            timeout=15,
        )
        if probe.returncode == 0:
            raise RuntimeError("corrupted ECS SQLite database was accepted instead of failing closed")
    finally:
        shutil.copy2(backup, db_path)
        backup.unlink(missing_ok=True)


def assert_weak_startup_is_blocked(base_env: dict[str, str]) -> None:
    weak = dict(base_env)
    weak["DPN_CEO_BOOT_CODE"] = "admin"
    result = subprocess.run(
        [sys.executable, "-c", "import secure_start; secure_start.validate_security_env()"],
        cwd=ROOT,
        env=weak,
        capture_output=True,
        text=True,
        timeout=10,
    )
    if result.returncode == 0:
        raise RuntimeError("weak CEO bootstrap credential was accepted")


def main() -> None:
    with tempfile.TemporaryDirectory(prefix="dpn-ecs-phase3-") as temp:
        temp_root = Path(temp)
        data_dir = temp_root / "data"
        security_dir = temp_root / "security"
        db_path = data_dir / "dpn_control.db"
        ceo_secret = "DPN-CEO-" + secrets.token_urlsafe(24)
        coo_secret = "DPN-COO-" + secrets.token_urlsafe(24)
        agent_secret = "DPN-AGENT-" + secrets.token_urlsafe(32)

        env = dict(os.environ)
        env.update(
            {
                "HOST": "127.0.0.1",
                "PORT": str(PORT),
                "DPN_DATA_DIR": str(data_dir),
                "DPN_DB": str(db_path),
                "DPN_BACKUP_DIR": str(data_dir / "backups"),
                "DPN_SECURITY_DIR": str(security_dir),
                "DPN_CEO_BOOT_CODE": ceo_secret,
                "DPN_COO_BOOT_CODE": coo_secret,
                "DPN_AGENT_API_KEY": agent_secret,
            }
        )

        assert_weak_startup_is_blocked(env)

        proc = start_server(env)
        try:
            health = wait_ready(proc)
            health_text = json.dumps(health)
            if "dpn_control.db" in health_text or str(temp_root) in health_text:
                raise RuntimeError("health endpoint leaked database/runtime filesystem paths")

            status, _ = request("GET", "/api/users")
            if status < 400:
                raise RuntimeError(f"unauthenticated protected route returned {status}")

            status, _ = request(
                "POST",
                "/api/login",
                {"email": "ceo@dpntechnology.com", "password": secrets.token_urlsafe(18)},
            )
            if status < 400:
                raise RuntimeError("invalid CEO login was accepted")

            token = login(ceo_secret)
            status, users = request("GET", "/api/users", token=token)
            if status != 200 or not isinstance(users, list):
                raise RuntimeError(f"authorized users route failed: {status}: {users}")

            if not db_path.exists() or db_path.stat().st_size == 0:
                raise RuntimeError("ECS runtime did not create its SQLite database")
            with sqlite3.connect(db_path) as conn:
                integrity = conn.execute("PRAGMA integrity_check").fetchone()[0]
                if integrity != "ok":
                    raise RuntimeError(f"ECS SQLite integrity check failed: {integrity}")
        finally:
            stop_server(proc)

        restart = start_server(env)
        try:
            wait_ready(restart)
            token = login(ceo_secret)
            status, _ = request("GET", "/api/users", token=token)
            if status != 200:
                raise RuntimeError("same-state ECS restart lost authenticated access")
        finally:
            stop_server(restart)

        assert_corrupt_db_fails_closed(env, db_path)

        recovered = start_server(env)
        try:
            wait_ready(recovered)
            token = login(ceo_secret)
            status, _ = request("GET", "/api/users", token=token)
            if status != 200:
                raise RuntimeError("restored ECS database did not recover successfully")
        finally:
            stop_server(recovered)

        print("DPN ECS Phase 3 runtime/recovery assurance PASS")


if __name__ == "__main__":
    main()
