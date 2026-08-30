DPN ECS v18.23 Command Center Active Alert Duplicate Hard Fix

This fixes the duplicate Active Alerts inside Command Center specifically.

Changed:
- frontend/dpn_v18_18_force.js: de-dupes alerts before Command Center render.
- frontend/control.js: fallback dashboard uses same de-dupe.
- server.py: /api/realtime/dashboard returns one active alert per source/server.
- Alert KPI count now uses the Command Center de-duped count.
- CLEAR_COMMAND_CENTER_DUPLICATE_ALERTS_WINDOWS.bat closes existing duplicate open rows in the database.

Run:
1. run.bat
2. Optional but recommended: CLEAR_COMMAND_CENTER_DUPLICATE_ALERTS_WINDOWS.bat
3. Open http://localhost:8080/control.html?v=18.23-command-alert-dedup-hard
4. Press Ctrl+F5 once.
