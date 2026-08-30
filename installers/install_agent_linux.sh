#!/usr/bin/env bash
export DPN_SERVER_URL="http://YOUR-DPN-CONTROL-SERVER:8080"
export DPN_AGENT_KEY="DPN-AGENT-CHANGE-ME"
export DPN_WATCH_SERVICES="ssh,docker"
python3 agents/server_monitor_agent.py
