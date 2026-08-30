#!/usr/bin/env bash
cd "$(dirname "$0")"
export HOST=0.0.0.0
export PORT=${PORT:-8080}
mkdir -p data/backups
export DPN_DATA_DIR="$PWD/data"
export DPN_DB="$PWD/data/dpn_control.db"
export DPN_BACKUP_DIR="$PWD/data/backups"
echo "Starting DPN ECS v15.1"
echo "Local URL: http://localhost:$PORT"
echo "LAN URL: http://$(hostname -I 2>/dev/null | awk '{print $1}'):$PORT"
echo "Do not browse to 0.0.0.0; it is only the bind address."
python3 -B server.py
