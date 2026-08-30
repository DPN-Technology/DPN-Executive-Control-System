DPN Executive Control System v18.42 - Live Monitoring Agents Fix

This build fixes Monitoring Agents reporting old database data as if it were live.

Changes:
- Agent rows now default to Offline unless last_seen is within the live heartbeat window.
- Stale agent CPU/RAM/Disk values are forced to 0 in runtime API responses.
- Realtime summary now applies live heartbeat truth to agent data.
- Monitoring Agents section now displays Live Agents, Offline/Stale counts, and last-seen age.
- /api/agent_hosts returns heartbeat_active, live_state, and last_seen_age_seconds.
- Section counts use heartbeat freshness instead of old saved status values.

Heartbeat timeout:
- Default: 90 seconds.
- Override with DPN_AGENT_HEARTBEAT_TIMEOUT in .env.

After replacing the package, run run.bat and press Ctrl+Shift+R in the browser once.
