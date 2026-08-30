DPN ECS v18.18 VERIFIED REAL FIX

This build patches the actual files served by run.bat/server.py:
- frontend/control.html
- frontend/control.css
- frontend/dpn_v18_18_force.js
- server.py
- run.bat

IMPORTANT:
1. Fully extract this zip into a NEW folder.
2. Close every old DPN ECS window.
3. Run run.bat from this v18.18 folder.
4. Open http://localhost:8080/control.html?v=18.18-real-fix
5. Press Ctrl + F5 once.

How to verify the new UI loaded:
- Command Center shows: "v18.18 verified UI loaded • Real-time dashboard active"
- Company Email shows: "v18.18 modern email UI loaded"
- Settings shows: "v18.18 real settings loaded"

Fixed in this verified build:
- CCTV is now visibly inside Command Center.
- Default CCTV camera entries are seeded on startup if missing.
- Queued Agent Commands are shown in Command Center.
- Pending queued agent commands have a Cancel button.
- POST /api/agent_commands/{id}/cancel cancels Pending commands.
- Company Email now uses a modern inbox/sent/compose/preview/reply/forward layout.
- Settings is now a real profile/email/extension/RFID/password page.
- Command Center real-time dashboard uses /api/realtime/dashboard?live=1 and refreshes every 5 seconds.
- Live dashboard bypasses the old server-side summary cache when live=1 is present.
- Section switching is overridden by the v18.18 force script so cached old handlers cannot redirect Settings or Email back to Command Center.

If you still do not see the v18.18 labels, you are running an older extracted folder or the browser is still on the old server/cache.
