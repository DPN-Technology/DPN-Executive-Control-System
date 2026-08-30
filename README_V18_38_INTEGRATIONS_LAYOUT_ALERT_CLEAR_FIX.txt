DPN Executive Control System v18.38
Integrations Layout + Numbered Alert Clear Fix

What changed:
- Restored the Integrations / Hooks section to the original ECS layout style:
  * Advanced Webhook Receiver
  * Webhook Rules
  * Integrations
  * Queued Agent Commands
- Added DPN WatchTower Bridge controls inside the original Integrations layout instead of replacing the whole section.
- Replaced the v18.37 layout override with v18.38.
- Fixed Clear Numbered Alerts so it clears backend attention records and refreshes sidebar badge numbers immediately.
- Added backend batch endpoint: /api/sections/clear_all_numbered
- Kept existing Command Center, CCTV, Alerts, RFID, WatchTower, and fast section fixes intact.

After replacing files:
1. Run run.bat
2. Open the ECS in your browser
3. Press Ctrl+Shift+R once to force reload the new frontend script
