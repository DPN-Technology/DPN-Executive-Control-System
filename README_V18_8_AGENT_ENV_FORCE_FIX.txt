DPN ECS v18.8 Agent ENV Force Fix

Fixes 403 Invalid agent API key when the visible keys match.
Root cause: server.py previously read only Windows process environment and did not reliably load .env from the ECS folder.

What changed:
- server.py force-loads .env from the same folder before AGENT_API_KEY is created.
- run.bat also loads .env into the ECS command window.
- Added AGENT_SETUP/FIX_403_SET_BOTH_KEYS_WINDOWS.bat to force both key files to the same value.

Use:
1. Extract this package.
2. Run AGENT_SETUP/FIX_403_SET_BOTH_KEYS_WINDOWS.bat once.
3. Close old ECS windows.
4. Run run.bat from this folder.
5. Run AGENT_SETUP/TEST_AGENT_CONNECTION_WINDOWS.bat.
6. Run AGENT_SETUP/run-agent-windows.bat.
