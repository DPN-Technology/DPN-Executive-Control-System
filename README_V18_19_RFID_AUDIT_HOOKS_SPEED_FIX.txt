DPN ECS v18.19 RFID / Audit / Hooks Speed Fix

Base: working v18.18 archive supplied by user.

Changes added while keeping v18.18 intact:
- Added RFID Door Control panel inside Command Center.
- Added door lock / unlock / secure controls in Command Center.
- Added RFID cards and recent door events inside Command Center.
- Expanded /api/realtime/dashboard to include RFID cards and recent door events.
- Added /api/audit_logs/fast for faster audit-section loading.
- Reworked Audit Logs UI into an audit console with counters, quick search, fast summary rows, clear/archive controls.
- Added /api/integrations/fast for faster Integrations / Hooks loading.
- Reworked Integrations / Hooks UI to load recent events and commands instead of full heavy tables on entry.
- Updated cache-buster to v18.19-rfid-audit-hooks-speed.

Run: run.bat
Then open: http://localhost:8080/control.html?v=18.19-rfid-audit-hooks-speed
Press Ctrl+F5 once after first run.
