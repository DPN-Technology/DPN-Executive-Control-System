NETWORK ACCESS NOTE:
0.0.0.0 is only the listen/bind address. Open http://localhost:8080 on the server, or http://YOUR-SERVER-IP:8080 from another computer.

# DPN Executive Control System v14.12 - Audit Log Management

This build repairs the post-v12 breakage and keeps the SOC/NOC header, advanced audit logs, Command Center server status, door control, and CCTV window.

## Fixed in v14.1
- Repaired frontend routing so the Command Center loads the new server/door/CCTV panels.
- Added cache-busting to CSS/JS so old v12/v13 files do not keep loading.
- Unregisters old service workers and clears old browser caches on load.
- Corrected CEO clearance to Purple.
- Prevented duplicate demo doors/cameras/integrations after repeated starts.
- Improved `run.bat` so an old server on port 8080 is closed before starting the new build.

## Run
Windows: double-click `run.bat`.

Linux/macOS:
```bash
./run.sh
```

Then open:
```text
http://localhost:8080
```

## Default Login
```text
ceo@dpntechnology.com
admin
```

## Important
If your browser still shows an older version, press `Ctrl + F5` once. This version also clears old app caches automatically.


## Code Purple ISP/WAN Isolation

The Command Center **Code Purple ISP/WAN Isolation** button queues an `isolate_wan` command to monitored systems configured as a **Gateway** or **Router**. This is intended for DPN-owned gateway/router systems only.

To make it execute for real on the monitored gateway client, set these environment variables on that gateway before starting the agent:

```bat
set DPN_AGENT_ID=DPN-GATEWAY-01
set DPN_ALLOW_NETWORK_ISOLATION=1
set DPN_WAN_INTERFACE=Ethernet
python agents\dpn_server_client_v10.py --server http://YOUR-DPN-CONTROL:8080 --agent-id DPN-GATEWAY-01 --key DPN-AGENT-CHANGE-ME
```

Linux example:

```bash
export DPN_AGENT_ID=DPN-GATEWAY-01
export DPN_ALLOW_NETWORK_ISOLATION=1
export DPN_WAN_INTERFACE=eth0
python3 agents/dpn_server_client_v10.py --server http://YOUR-DPN-CONTROL:8080 --agent-id DPN-GATEWAY-01 --key DPN-AGENT-CHANGE-ME
```

Add the gateway in the Servers page with role `Gateway` or `Router` and matching Agent ID. Without those settings, the client remains in safe/log-only mode.

## v14.4 Server & System Type Classification

Servers & Systems now includes a **System Type** field so each monitored asset can be marked as a Gateway, Router, Firewall, Core Switch, Access Switch, Server, Virtual Machine, Workstation, Laptop, CCTV NVR, CCTV Camera, RFID Controller, Door Reader, UPS, Printer, VoIP System, Access Point, or PC.

New fields added to monitored assets:
- System Type
- Hostname
- MAC Address
- Operating System
- Location
- Owner
- Parent Device / upstream device

Code Purple ISP/WAN isolation now targets systems classified as **Gateway**, **Router**, or matching gateway/router role metadata. Internal servers and PCs remain visible for internal control.


## v14.5 CEO Full Lockdown + Overall Control Server Architecture

This build adds a full emergency containment workflow for DPN Technology. The **CEO Full Lockdown** button now performs these actions from the Command Center:

1. Locks every managed RFID/security door.
2. Queues `isolate_wan` for systems classified as **Gateway**, **Router**, or **Firewall**.
3. Queues `isolate_network` for systems classified as **Server**, **PC**, **Workstation**, **Laptop**, or **Virtual Machine / VM**.
4. Writes a Purple-clearance audit log entry with the CEO role and clearance stored separately.
5. Creates a critical alert showing how many isolation commands were queued.

### Required Overall Control Server

For safe control of the entire DPN network, run this application on a dedicated isolated management machine such as:

```text
DPN-OCS01 - Overall Control Server
Type: Overall Control Server / Management Server
Network: Dedicated management VLAN or physically separate admin network
Access: CEO Purple Clearance only
Purpose: Control all agents, RFID controllers, CCTV/NVR systems, gateway/router/firewall actions, and emergency lockdowns
```

Recommended layout:

```text
ISP / WAN
  -> DPN-GW01 Gateway
  -> DPN-RTR01 Router
  -> DPN-FW01 Firewall
  -> DPN Internal Network

Separate Management Path:
DPN-OCS01 Overall Control Server
  -> Management VLAN / Admin Switch
  -> Agents on servers, PCs, RFID controllers, CCTV/NVR, gateway/router/firewall
```

The Overall Control Server should **not** depend on the normal production servers it controls. That way CEO Lockdown can still issue commands during an incident.

### Agent Safety Controls

Network isolation commands are safe/log-only by default. On each monitored system, enable only the actions you want that machine to perform.

For Gateway/Router/Firewall WAN isolation:

```bat
set DPN_ALLOW_NETWORK_ISOLATION=1
set DPN_WAN_INTERFACE=Ethernet-WAN
```

For Server/PC internal network isolation:

```bat
set DPN_ALLOW_INTERNAL_NETWORK_ISOLATION=1
set DPN_LAN_INTERFACE=Ethernet
```

Linux example:

```bash
export DPN_ALLOW_INTERNAL_NETWORK_ISOLATION=1
export DPN_LAN_INTERFACE=eth0
```

Only configure interface names after verifying them on the actual device. Wrong interface names will prevent the command from executing.


## v14.6 Secure Login + Advanced Company Email

- Removed the visible default local login credentials from the login screen.
- Added message detail viewing from Inbox and Sent.
- Added Reply and Forward actions.
- Added file attachment support in local database mode.
- Added attachment chips in message view.
- Improved Inbox/Sent/Compose layout with search/filtering.

Default bootstrap credentials still exist for first local setup unless changed in the Users module:
- ceo@dpntechnology.com
- admin

Change the CEO password before production use.

## v14.7 Email UI Upgrade
- Rebuilt Company Email into a cleaner three-pane mail center.
- Added folder sidebar, unread/priority counters, message preview list, reader panel, improved compose screen, reply, forward, attachments, search, and priority filtering.

## v14.9 Update — Clearance Matrix + Advanced Inventory

- Updated the DPN Technology clearance matrix with Level 1 Green, Level 2 Yellow, Level 3 Red, and Level 4 Purple.
- Inventory now supports sections/categories for sorting: Servers, Networking, Workstations, CCTV, RFID / Doors, Power / UPS, VoIP, Storage, Licenses, Tools, Merchandise, Parts, and General.
- Inventory cards can be clicked to view and edit the full asset record.
- Added inventory fields: section, asset type, condition, criticality, cost/value, reorder level, and last audit date.
- Added inventory search, clearance filter, status filter, and sort controls.


## v14.15 User Settings
- Added numbered badges to each left-side section.
- Counters show items needing attention, including unread email, open alerts, server issues, RFID door issues, CCTV events, inventory warnings, webhook events, door denials, and audit activity.
- Counts refresh on login, refresh, and every section change.

## v14.11 Section Alert Clearing

This build adds clear/acknowledge controls for section badge counters.

- Any section with a red/yellow number badge now shows a **Clear Section Alerts** card at the top of that module.
- Clearing a section updates the badge count immediately.
- Alerts and CCTV events are marked closed.
- Company Email clears unread inbox items by marking them read.
- Servers, doors, RFID cards, inventory, agents, integrations, CCTV cameras, users, door events, and webhook events are marked as acknowledged with an internal `attention_cleared` flag.
- Audit logs remain immutable; clearing audit attention records the acknowledgement instead of deleting logs.
- All clear actions are written to the audit log as `CLEAR_SECTION_ALERTS`.

This keeps the system audit-grade while allowing the CEO/authorized users to clear badges after review.

## v14.15 User Settings
- Audit logs now support OPEN, ACKNOWLEDGED, ARCHIVED, and DELETED states.
- Clear Selected / Clear All marks records as ACKNOWLEDGED instead of permanently deleting them.
- Archive Selected / Archive All removes logs from the active view while preserving searchable history.
- CEO Delete Archived marks archived logs as DELETED and requires CEO/Purple access.
- Audit section badges now count OPEN audit records only.


## v14.15 User Settings
- Removed visible default login credential notice from the login screen.
- Removed prefilled login email/password fields from the login screen.
- Replaced old V5/v13 wording with a clean advanced command center description.


## v14.15 User Settings
- Added Settings tab in the sidebar.
- Users can update name, company email, extension, and RFID/badge UID.
- Users can change their own password after entering the current password.
- Role, clearance, and CEO override remain administrator-controlled.
- Profile and password changes are audit logged.


## v14.15 Performance Optimized
- Reduced repeated API refreshes when switching sections.
- Added cached section counters and header status updates.
- Removed expensive service-worker/cache clearing on every page load.
- Added static file browser caching and lightweight render containment.
- Fixed missing title element guard that could slow/break section loading.


## v16 Encryption Secure

This build adds application-layer encryption for email bodies and email attachments, PBKDF2 password hashing, encrypted backups, and a generated master key. Read `README_V16_ENCRYPTION.md` before production deployment.



## v17.2 Company Documents Route Fix
- Fixed the Company Documents sidebar button routing to Command Center.
- Company Documents is now handled directly in the primary `show()` router.
- Updated frontend cache-busting to `v=17.2-docs-route-fix`.
- The browser cache/service worker is cleared on load so older v14/v15/v17 scripts do not keep running.

After extracting this build, close the browser tab, run `run.bat`, then open `http://localhost:8080`. If your browser still shows the old page, press `Ctrl + F5`.
