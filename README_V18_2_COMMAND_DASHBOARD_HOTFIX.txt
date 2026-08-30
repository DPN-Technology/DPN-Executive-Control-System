DPN Executive Control System v18.2 Command Dashboard Hotfix

Fixed:
- Command Dashboard server cards not appearing reliably.
- Slow dashboard load caused by separate full-table API calls.
- Dashboard now uses /api/realtime/summary for servers, doors, agents, cameras, KPIs, and alerts in one request.
- Added a lightweight 5-second dashboard-only live refresh.
- Updated service-worker cache name so browsers pull the new control.js/control.css instead of stale files.

After replacing files:
1. Run run.bat or run.sh.
2. Open http://localhost:8080.
3. Press Ctrl+F5 once if the browser still shows an older screen.
4. Login with your current CEO account.
5. Open Command Dashboard. Servers should show under “Server Status Command Center.”

If servers show Offline / Unreachable:
- The dashboard is now displaying the records correctly.
- Offline means the configured host/port or monitored-system agent is not responding.
- Edit the server in the Servers module and verify host, port, Agent ID, and monitor protocol.
