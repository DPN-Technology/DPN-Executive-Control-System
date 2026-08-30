DPN Executive Control System v18.37
WatchTower Integrations Section + Numbered Alert Clear Controls

Added:
- DPN WatchTower Bridge panel inside Integrations / Hooks.
- WatchTower node status, online/offline count, bridge endpoint list, example payloads, and test event button.
- Save WatchTower Bridge integration button.
- WatchTower endpoints shown in the UI:
  - GET /api/ecs/live
  - GET /api/watchtower/live
  - POST /api/watchtower/data
  - POST /api/watchtower/heartbeat
  - POST /api/watchtower/event
- Global Clear Numbered Alerts button in the top bar.
- Small Clear buttons on sidebar sections that currently show a numbered attention badge.

Behavior:
- Clear buttons acknowledge/clear attention items for that section without deleting the records.
- Alert records are closed only through the existing section clear endpoint.
- Server, CCTV, door, integration, webhook, email, audit, and inventory attention counts are updated after clearing.
- Existing v18.36 RFID/CCTV/WatchTower live-control backend remains intact.

Use:
1. Run run.bat.
2. Log in.
3. Open Integrations / Hooks to configure or test DPN WatchTower.
4. Use Clear Numbered Alerts in the header or the sidebar Clear buttons beside numbered sections.
5. Press Ctrl+Shift+R once after replacing the package.
