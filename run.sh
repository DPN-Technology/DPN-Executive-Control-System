#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export HOST="${HOST:-0.0.0.0}"
export PORT="${PORT:-8080}"
mkdir -p data/backups data/security
export DPN_DATA_DIR="${DPN_DATA_DIR:-$PWD/data}"
export DPN_DB="${DPN_DB:-$PWD/data/dpn_control.db}"
export DPN_BACKUP_DIR="${DPN_BACKUP_DIR:-$PWD/data/backups}"
export DPN_SECURITY_DIR="${DPN_SECURITY_DIR:-$PWD/data/security}"

echo "Starting DPN ECS secure launcher"
echo "Local URL: http://localhost:$PORT"
echo "LAN URL: http://$(hostname -I 2>/dev/null | awk '{print $1}'):$PORT"
echo "Do not browse to 0.0.0.0; it is only the bind address."
python3 -B secure_start.py
