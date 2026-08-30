DPN Executive Control System v18.30 - Section Navigation Restore Fix

This build fixes the v18.29 navigation overbinding bug.

Root cause:
- v18.29 normalized blank/unrecognized button routes to dashboard.
- The sidebar binder then rewired normal sections like Servers, Users, Documents, Email, Audit Logs, etc. to Command Center.

Fixes included:
- Command Center still opens correctly.
- CCTV still opens quickly and keeps its restored layout.
- Alerts still opens quickly and keeps its restored layout.
- All other sidebar sections are restored to their correct routes.
- CEO LOCKDOWN is not overwritten by the nav repair binder.
- server.py frontend serving repair from v18.28 is preserved so patch scripts load correctly.

Recommended after replacing package:
1. Run run.bat.
2. In the browser, press Ctrl+Shift+R once.
