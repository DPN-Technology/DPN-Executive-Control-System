DPN ECS v18.17 VERIFIED FIX

Changed files:
- frontend/control.js
- frontend/control.css
- frontend/control.html
- server.py

Verified fixes included:
1. Command Center now uses /api/realtime/dashboard and renders a CCTV Command Center panel directly inside Command Center.
2. Added Queued Agent Commands panel in Command Center. Pending commands can be cancelled before the agent picks them up.
3. Added backend POST /api/agent_commands/<id>/cancel.
4. Company Email is overridden with a modern 3-pane mail interface: folders, message list, reader, compose, reply, forward, priority, clearance, and attachments.
5. Settings is overridden with a real Account Settings panel for profile information, company email, extension, RFID, and password update.
6. Section switching is faster because the Command Center uses the summary API and lightweight 10-second real-time refresh instead of loading every module separately.
7. Cache version bumped to v18.17. Use Ctrl+F5 once after first launch.

Run:
- run.bat
- open the ECS link
- press Ctrl+F5 once
