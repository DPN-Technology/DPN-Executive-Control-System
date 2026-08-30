DPN ECS v18.12 Performance + Clear Alerts Fix

Fixes included:
- Command Center now uses one fast realtime summary call instead of loading users, inventory, audit logs, door events, and CCTV events separately.
- Added /api/realtime/dashboard alias so old frontend calls do not 404 or slow down.
- Increased safe summary caching and added section-count caching.
- Added Clear Alerts buttons to Command Center alert panels and section pages.
- Clear buttons acknowledge/close attention flags without deleting records.
- Header refresh is reduced to 60 seconds to stop extra background load.

After updating:
1. Run run.bat
2. Press Ctrl + F5 once in the browser.
3. Use Clear Alerts on Command Center, Servers, CCTV, Doors, Alerts, Door Events, Webhook Events, etc.
