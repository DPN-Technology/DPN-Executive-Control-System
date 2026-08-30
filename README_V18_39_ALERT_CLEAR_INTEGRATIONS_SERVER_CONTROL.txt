DPN Executive Control System v18.39
Alert Clear + Integrations Layout Restore + Command Center Server Control

CHANGES
1. Alert clearing repaired
- Clear Numbered Alerts now hard-clears the backend section attention state.
- The /api/section_counts endpoint now supports force refresh and no longer reuses stale badge counts after a clear.
- Section clear buttons update the backend, flush count caches, and repaint the sidebar badges immediately.

2. Integrations / Hooks layout restored
- The Integrations section now uses the original layout order:
  Advanced Webhook Receiver
  DPN WatchTower Bridge
  Webhook Rules
  Integrations
  Queued Agent Commands
- WatchTower was added as a normal DPN-style card instead of replacing the whole Integrations layout.

3. Command Center server control panel added
- Added an All Server Control Panel in Command Center by the Servers & Systems area.
- Added fleet controls:
  Status All
  Start All
  Restart All
  Shutdown All
  Isolate WAN All
  Restore WAN All
  Refresh Servers
- Added per-server controls directly on Command Center server cards.
- Added backend endpoint /api/servers/power_all to queue commands for all configured servers.

INSTALL
1. Replace the previous ECS folder with this v18.39 folder.
2. Run run.bat.
3. In the browser press Ctrl+Shift+R once to force reload the frontend scripts.

NOTES
- Records are not deleted when clearing alerts; they are acknowledged/closed/attention-cleared so audit history remains available.
- Server control commands queue to the monitoring/server agent. The server must have an active ECS agent/heartbeat to receive and complete commands.
