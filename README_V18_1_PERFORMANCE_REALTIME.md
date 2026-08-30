# DPN Executive Control System v18.1 Performance + Real-Time Data Upgrade

## What changed

- Added `/api/realtime/summary` so the dashboard, servers, agents, doors, KPIs, alerts, and live system data load from one fast API call instead of many separate calls.
- Added SQLite performance tuning: WAL mode, NORMAL sync, memory temp store, larger cache, and optimized indexes for dashboards, inboxes, alerts, audit logs, servers, agents, doors, inventory, CCTV, webhooks, and documents.
- Updated the service worker so API calls and core UI files are network-first. This prevents stale cached JavaScript/CSS from making the app feel slow or broken after updates.
- Added real-time dashboard refresh every 5 seconds for the main live sections.
- Updated the monitored-system client default heartbeat interval from 15 seconds to 5 seconds for faster real-time CPU/RAM/disk updates.
- Added real-time UI indicators showing when live data is active.

## Real-time agent command

Run this on each monitored machine:

```bash
python agents/dpn_server_client_v10.py --server http://YOUR-DPN-CONTROL:8080 --agent-id DPN-118 --key DPN-AGENT-CHANGE-ME --interval 5
```

## Recommended production notes

- Change `DPN_AGENT_API_KEY` before production use.
- Run the server on a wired machine if possible.
- Keep the database on a local SSD, not a network drive.
- For large deployments, keep agent heartbeat intervals between 5 and 10 seconds.
- Use Ctrl+F5 once after installing this upgrade so the browser replaces old cached files.
