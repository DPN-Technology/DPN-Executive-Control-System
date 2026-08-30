DPN Executive Control System v18.41
Door Events + Webhook/Integration Event Feeds

WHAT CHANGED
- Door Events now records actual door activity instead of only showing generic records.
- Manual ECS door commands write Door Events rows with door, actor, command, method, result, and details.
- RFID scans write Door Events rows showing card UID, assigned user when known, decision, and reason.
- Auto-lock events write Door Events rows when a door locks itself after the configured delay.
- Traditional RFID/door controllers can post door activity to /api/doors/{door_id}/event.
- Webhook Events now records inbound webhooks and integration activity.
- Integrations API key edits/adds, WatchTower bridge saves, WatchTower test events, WatchTower data, and /api/integrations/event posts all feed Webhook Events.

DOOR CONTROLLER EVENT ENDPOINT
POST /api/doors/{door_id}/event
Header: X-DPN-Agent-Key: your-agent-key
Example:
{
  "event_action":"unlock",
  "method":"RFID",
  "card_uid":"DPN-RFID-CEO-0118",
  "decision":"Granted",
  "reason":"Access granted by controller"
}

INTEGRATION EVENT ENDPOINT
POST /api/integrations/event
Header: X-DPN-Agent-Key: your-agent-key
Example:
{
  "source":"NVR-01",
  "integration_name":"Main NVR",
  "type":"recording_started",
  "severity":"Medium",
  "title":"Recording Started",
  "message":"Camera 2 started recording"
}

NEW UI ROUTES
- Door Events: fast event feed with Total, RFID Events, Manual Events, Unlock/Granted, Denied/Failed counters.
- Webhook Events: fast event feed with webhook receiver, integrations, WatchTower, and payload previews.

DEPLOYMENT
1. Replace the old v18.40 folder with this v18.41 folder.
2. Run run.bat.
3. Log in and press Ctrl+Shift+R once in the browser.
