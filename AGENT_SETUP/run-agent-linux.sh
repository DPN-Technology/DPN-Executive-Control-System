#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -f agent-config.env ]; then
  echo "Missing agent-config.env"
  echo "Copy agent-config.example.env to agent-config.env and edit it first."
  exit 1
fi
set -a
source agent-config.env
set +a
: "${DPN_CONTROL_URL:=http://localhost:8080}"
: "${DPN_AGENT_ID:=$(hostname)}"
: "${DPN_AGENT_INTERVAL:=5}"
echo "Starting DPN Server Agent..."
echo "ECS URL: $DPN_CONTROL_URL"
echo "Agent ID: $DPN_AGENT_ID"
python3 ../agents/dpn_server_client_v10.py --server "$DPN_CONTROL_URL" --agent-id "$DPN_AGENT_ID" --key "$DPN_AGENT_API_KEY" --interval "$DPN_AGENT_INTERVAL"
