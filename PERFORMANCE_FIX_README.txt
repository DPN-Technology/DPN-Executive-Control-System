DPN Executive Control System v18.11 Performance Fix

What was optimized:
- Removed full dashboard repaint timers that were refreshing every 5 seconds.
- Changed background refresh to lightweight header/status checks every 30 seconds.
- Added frontend summary caching so dashboard sections do not spam the backend.
- Added backend /api/realtime/summary micro-cache for repeated dashboard requests.
- Stopped agent heartbeat audit-log spam by default. Heartbeats every 5 seconds were creating constant database writes.
- Added extra SQLite indexes for servers, agents, alerts, CCTV, doors, and email inbox queries.
- Kept manual Refresh Now available when you want instant updated data.

How to run:
1. Extract this folder.
2. Run run.bat.
3. Open the browser.
4. Press Ctrl + F5 once.

Optional diagnostic mode:
Only enable heartbeat audit logging if troubleshooting agents:
set DPN_AUDIT_AGENT_HEARTBEATS=1

Recommended agent interval:
Use 10 to 15 seconds for normal 24/7 use.
Use 5 seconds only while testing.
