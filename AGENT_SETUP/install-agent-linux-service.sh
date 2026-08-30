#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [ "$EUID" -ne 0 ]; then
  echo "Run with sudo: sudo ./install-agent-linux-service.sh"
  exit 1
fi
if [ ! -f agent-config.env ]; then
  echo "Missing agent-config.env"
  echo "Copy agent-config.example.env to agent-config.env and edit it first."
  exit 1
fi
BASE_DIR="$(cd .. && pwd)"
cat >/etc/systemd/system/dpn-server-agent.service <<EOF2
[Unit]
Description=DPN Server Monitor Agent
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=$BASE_DIR/AGENT_SETUP
ExecStart=$BASE_DIR/AGENT_SETUP/run-agent-linux.sh
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF2
systemctl daemon-reload
systemctl enable dpn-server-agent
systemctl restart dpn-server-agent
systemctl status dpn-server-agent --no-pager || true
