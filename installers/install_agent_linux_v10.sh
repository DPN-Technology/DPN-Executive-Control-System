#!/bin/sh
read -p "Enter DPN Control URL (example http://192.168.1.50:8080): " SERVER
read -p "Enter Agent ID / Server Name (example DPN-118): " AGENT
read -p "Enter Agent API Key: " KEY
python3 agents/dpn_server_client_v10.py --server "$SERVER" --agent-id "$AGENT" --key "$KEY"
