DPN ECS v18.6 Agent 403 Key Fix

Fixes the agent startup error:
urllib.error.HTTPError: HTTP Error 403: Forbidden

Root cause:
The ECS backend was not automatically loading .env before reading DPN_AGENT_API_KEY.
That caused ECS to keep using the default key while the agent used the key from agent-config.env.

What changed:
1. server.py now automatically loads .env on startup.
2. .env and AGENT_SETUP/agent-config.env now contain the same agent key.
3. The agent now prints a clear 403 explanation instead of a long traceback.
4. Added AGENT_SETUP/TEST_AGENT_CONNECTION_WINDOWS.bat.

Current packaged key:
DPN-AGENT-KEY-CHANGE-ME-2026

Recommended setup:
1. Start ECS using run.bat.
2. On the monitored server, open AGENT_SETUP/agent-config.env.
3. Set DPN_CONTROL_URL to the ECS computer IP, example:
   DPN_CONTROL_URL=http://192.168.1.13:8080
4. Set DPN_AGENT_ID, example:
   DPN_AGENT_ID=DPN-118
5. Make sure DPN_AGENT_API_KEY matches ECS .env exactly.
6. Run AGENT_SETUP/TEST_AGENT_CONNECTION_WINDOWS.bat.
7. If test says ok:true, run AGENT_SETUP/run-agent-windows.bat.

Keep shutdown/isolation disabled until monitoring works.
