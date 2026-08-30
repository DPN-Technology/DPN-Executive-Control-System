@echo off
setx DPN_SERVER_URL "http://YOUR-DPN-CONTROL-SERVER:8080"
setx DPN_AGENT_KEY "DPN-AGENT-CHANGE-ME"
setx DPN_WATCH_SERVICES "Spooler"
echo Edit the values above, then run: python agents\server_monitor_agent.py
pause
