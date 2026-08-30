DPN ECS v18.36 - RFID / CCTV / WatchTower Live Control

Built on v18.35 Fast Sections / No Reload Fix.

Major additions:
1. Heartbeat-truth status model
   - Servers, CCTV cameras, and RFID doors now display Offline unless they have an active recent heartbeat.
   - Old saved Online/Running values no longer make disconnected devices look online.
   - Default timeout values:
     DPN_SERVER_HEARTBEAT_TIMEOUT=90
     DPN_CCTV_HEARTBEAT_TIMEOUT=90
     DPN_DOOR_HEARTBEAT_TIMEOUT=90
     DPN_WATCHTOWER_HEARTBEAT_TIMEOUT=120

2. RFID door editing and traditional controller support
   - RFID Doors section now allows editing each door.
   - Added controller URL, controller type, protocol, vendor, API key, heartbeat key, control mode.
   - Supported bridge/protocol labels include generic_http, wiegand_bridge, osdp_bridge, zkteco_bridge, hid_vertx_bridge, watchtower.
   - Adding a new door defaults it to Offline until a heartbeat is received.

3. RFID door auto-lock
   - Each door has selectable auto-lock on/off.
   - Default is enabled with 5 seconds.
   - Unlock commands automatically schedule the door to lock again after its configured delay.
   - Auto-lock is applied opportunistically during API activity so it does not require a separate service.

4. CCTV control upgrade
   - CCTV Security now supports editable camera/NVR integrations.
   - Added stream URL, base control URL, controller type, protocol, vendor, API key, heartbeat key, PTZ support, download setting, recording path.
   - Added Record, Stop, Snapshot, Enable, Disable, PTZ buttons.
   - Added recording/event download support. If no video file has been uploaded, ECS downloads a JSON manifest explaining the missing local recording file.

5. Command Center live sync
   - Door control now shows Online/Offline heartbeat status.
   - CCTV status in Command Center uses the same CCTV camera data as the CCTV Security section.
   - Servers, cameras, and doors all follow live heartbeat status.

6. DPN WatchTower integration
   - WatchTower can pull live ECS data with:
       GET /api/ecs/live
       Header: X-DPN-Agent-Key: your agent key
   - WatchTower can send data back with:
       POST /api/watchtower/data
       Header: X-DPN-Agent-Key: your agent key
   - WatchTower can send heartbeat only with:
       POST /api/watchtower/heartbeat
   - WatchTower can send alerts/events with:
       POST /api/watchtower/event

7. Device heartbeat endpoints
   - Server/agent heartbeat already exists:
       POST /api/agent/heartbeat
   - RFID door heartbeat:
       POST /api/doors/{id}/heartbeat
   - CCTV heartbeat:
       POST /api/cctv/{id}/heartbeat
   - All require X-DPN-Agent-Key.

Example RFID Door Heartbeat:
POST /api/doors/1/heartbeat
Headers: X-DPN-Agent-Key: DPN-AGENT-CHANGE-ME
Body:
{
  "status": "Online",
  "state": "Locked",
  "last_event": "Controller heartbeat OK"
}

Example CCTV Heartbeat:
POST /api/cctv/1/heartbeat
Headers: X-DPN-Agent-Key: DPN-AGENT-CHANGE-ME
Body:
{
  "status": "Online",
  "recording": "Enabled",
  "motion_status": "Clear",
  "last_event": "Camera heartbeat OK"
}

Example WatchTower Data Push:
POST /api/watchtower/data
Headers: X-DPN-Agent-Key: DPN-AGENT-CHANGE-ME
Body:
{
  "node_id": "DPN-WATCHTOWER-01",
  "hostname": "DPN WatchTower",
  "version": "1.0",
  "status": "Online",
  "servers": [],
  "cctv_cameras": [],
  "doors": [],
  "alerts": []
}
