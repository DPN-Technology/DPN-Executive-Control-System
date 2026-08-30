DPN ECS v18.22 Active Alert Duplicate Server Fix

Fixed:
- Active Alerts no longer shows duplicate rows for the same server/source/title/severity.
- Realtime summary API deduplicates alert rows before sending dashboard data.
- Command Center deduplicates server cards by agent_id/name/host.
- Startup and agent heartbeat close duplicate active alert records while keeping the newest alert.
- Added CLEAR_DUPLICATE_ACTIVE_ALERTS_WINDOWS.bat for manual cleanup if old duplicates remain in the database.

Run:
1. run.bat
2. Open http://localhost:8080/control.html?v=18.22-active-alert-dedup
3. Press Ctrl+F5 once.
