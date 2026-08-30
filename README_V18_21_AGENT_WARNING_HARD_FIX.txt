DPN ECS v18.21 Agent Warning Hard Fix

This build disables the generic "Agent Resource Warning" generator entirely because it was still creating false warnings for DPN-118 even while live CPU/RAM/Disk/Ping data was healthy.

What changed:
- Agent heartbeat still updates live CPU/RAM/Disk/Ping.
- Generic "Agent Resource Warning" / "Agent Resource Alert" is no longer generated from healthy heartbeats.
- Existing generic warnings are auto-closed at ECS startup.
- Existing generic warnings are also auto-closed every time the agent sends a heartbeat.
- Added CLEAR_AGENT_RESOURCE_WARNINGS_WINDOWS.bat for manual cleanup if browser/API cache still shows an old warning.

Run:
1. Stop old ECS windows.
2. Extract this build into a new folder.
3. Run run.bat.
4. Start the DPN-118 agent.
5. Press Ctrl+F5 in the browser.

If an old warning still appears, run CLEAR_AGENT_RESOURCE_WARNINGS_WINDOWS.bat once, restart ECS, and refresh the page.
