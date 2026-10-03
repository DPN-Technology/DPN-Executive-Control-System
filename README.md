<!-- DPN-REPO-HERO:START -->
<p align="center">
  <img src=".github/readme-hero.svg" alt="DPN Executive Control System" width="100%">
</p>

<p align="center">
  <img alt="DPN Technology" src="https://img.shields.io/badge/DPN-Technology-111111?style=flat-square&logo=github">
  <img alt="Development" src="https://img.shields.io/badge/Development-Active-F0193C?style=flat-square">
  <img alt="Organization" src="https://img.shields.io/badge/Organization-DPN--Technology-F0193C?style=flat-square">
</p>

<!-- DPN-REPO-HERO:END -->

<!-- DPN-LIVE-STATUS:START -->
<p align="center">
  <img alt="Latest release" src="https://img.shields.io/github/v/release/DPN-Technology/DPN-Executive-Control-System?display_name=tag&sort=semver&style=flat-square&label=release">
  <img alt="Last commit" src="https://img.shields.io/github/last-commit/DPN-Technology/DPN-Executive-Control-System?style=flat-square&label=last%20commit">
  <img alt="Open issues" src="https://img.shields.io/github/issues/DPN-Technology/DPN-Executive-Control-System?style=flat-square">
  <img alt="Repository size" src="https://img.shields.io/github/repo-size/DPN-Technology/DPN-Executive-Control-System?style=flat-square">
</p>
<!-- DPN-LIVE-STATUS:END -->

<!-- DPN-REPO-SHOWCASE:START -->
<p align="center"><img src=".github/repo-showcase.svg" alt="DPN Executive Control System capabilities" width="100%"></p>

<p align="center">
  <a href="https://github.com/DPN-Technology/DPN-Executive-Control-System/releases"><strong>Releases</strong></a>
  &nbsp;•&nbsp;
  <a href="https://github.com/DPN-Technology/DPN-Executive-Control-System/issues"><strong>Issues</strong></a>
  &nbsp;•&nbsp;
  <a href="https://github.com/DPN-Technology/DPN-Executive-Control-System/pulls"><strong>Pull Requests</strong></a>
</p>
<!-- DPN-REPO-SHOWCASE:END -->

<!-- DPN-REPO-DETAILS:START -->

## Product Architecture

```mermaid
flowchart LR
  E[Executive Web Console] --> A[Control API]
  A --> G[Monitoring Agents]
  A --> S[RFID / Doors / CCTV]
  A --> V[Encrypted Documents / Vault]
  A --> I[WatchTower / Webhooks / Integrations]
  A --> D[(Operational Database & Audit)]
```

## Feature Matrix

| Area | What this repository covers |
| --- | --- |
| **Infrastructure** | Servers, endpoints, monitoring agents and remote commands |
| **Security** | RFID, doors, CCTV, clearance and emergency controls |
| **Operations** | Alerts, audit, documents, inventory and command history |
| **Integration** | WatchTower, webhooks, messaging and external systems |

## Visual Evidence

<table>
<tr>
<td align="center"><img src="frontend/assets/reference.png" alt="Interface reference" width="100%"><br><sub>Interface reference</sub></td>
<td align="center"><img src="frontend/assets/dpn-technology-logo.png" alt="DPN identity" width="100%"><br><sub>DPN identity</sub></td>
</tr>
</table>

> Visuals above are repository-native assets or verified project captures already committed within the DPN organization. No synthetic runtime screenshot is presented as a real capture.

## Install & Run

| | |
| --- | --- |
| **Primary target** | Windows / Linux |
| **Fast path** | Use the supplied `run.bat` / `run.sh`; deployment and agent installers are included for managed hosts. |
| **Setup reference** | [Open setup documentation](README_V15_DEPLOYMENT.md) |

## Security, Architecture & Release

| Resource | Purpose |
| --- | --- |
| [Security policy](SECURITY.md) | Vulnerability reporting, protected-data guidance and security expectations |
| [Architecture](docs/ARCHITECTURE.md) | System boundaries, major components and engineering model |
| [Release process](RELEASE_PROCESS.md) | How versioned releases are prepared and validated |
| [GitHub Releases](https://github.com/DPN-Technology/DPN-Executive-Control-System/releases) | Published versions and downloadable release artifacts |

> **Repository presentation rule:** status, release and security claims in this README should stay tied to repository evidence. Visual polish must not imply a capability is production-ready when the underlying project documentation says otherwise.

<!-- DPN-REPO-DETAILS:END -->

<!-- DPN-ECOSYSTEM:START -->

## DPN Ecosystem

**Category:** Executive Operations & Security

[**DPN Watch Tower**](https://github.com/DPN-Technology/DPN-Watch-Tower) · [**DPN Operational Control**](https://github.com/DPN-Technology/DPN-Operational-Control) · [**DPN Network Mapper**](https://github.com/DPN-Technology/DPN-Network-Mapper)

<details>
<summary><strong>Explore the broader DPN Technology platform</strong></summary>

| Control & Infrastructure | Business Operations | Development & AI | Simulation & Interactive |
| --- | --- | --- | --- |
| [DPN Operational Control](https://github.com/DPN-Technology/DPN-Operational-Control) | [DPN One](https://github.com/DPN-Technology/DPN-One) | [DPN AI](https://github.com/DPN-Technology/DPN-AI) | [DPN War Simulator](https://github.com/DPN-Technology/DPN-War-Simulator) |
| [DPN Executive Control System](https://github.com/DPN-Technology/DPN-Executive-Control-System) | [DPN Human Resources](https://github.com/DPN-Technology/DPN-Human-Resources-Software) | [Death the Developer](https://github.com/DPN-Technology/DPN-Death-the-Developer) | [Tool & Die Simulator](https://github.com/DPN-Technology/DPN-Tool-Die-Simulator) |
| [DPN WatchTower](https://github.com/DPN-Technology/DPN-Watch-Tower) | [DPN Workforce](https://github.com/DPN-Technology/DPN-Workforce-Time-Management-System) | [DPN Website](https://github.com/DPN-Technology/DPN-Website) | [MemeSpace](https://github.com/DPN-Technology/MemeSpace) |
| [DPN Network Mapper](https://github.com/DPN-Technology/DPN-Network-Mapper) | [DPN Service Desk](https://github.com/DPN-Technology/DPN-Service-Desk) | [DPN FiveM Resources](https://github.com/DPN-Technology/DPN-QB-FiveM-Scripts) | [DPN Aqua Labs](https://github.com/DPN-Technology/DPN-Aqua-Labs-Point-of-Sale-System) |

</details>

<!-- DPN-ECOSYSTEM:END -->

<p align="center"><img src="frontend/assets/dpn-technology-logo.png" alt="DPN Executive Control System" width="220"></p>
<h1 align="center">DPN Executive Control System</h1>

<p align="center"><strong>Developed by DPN Technology</strong></p>

<p align="center">
  <img alt="Version" src="https://img.shields.io/badge/Version-v18.42-7c3aed?style=for-the-badge">
  <img alt="Status" src="https://img.shields.io/badge/Status-Active%20Development-16a34a?style=for-the-badge">
  <img alt="Repository" src="https://img.shields.io/badge/Repository-Private-111827?style=for-the-badge">
  <img alt="Publisher" src="https://img.shields.io/badge/Publisher-DPN%20Technology-6d28d9?style=for-the-badge">
    <a href="https://github.com/DPN-Technology/DPN-Executive-Control-System/actions/workflows/ci.yml"><img alt="CI Passing" src="https://img.shields.io/badge/CI-PASSING-16a34a?style=for-the-badge"></a>
  <a href="https://github.com/DPN-Technology/DPN-Executive-Control-System/releases/tag/v18.42"><img alt="Latest Release v18.42" src="https://img.shields.io/badge/Latest%20Release-v18.42-2563eb?style=for-the-badge"></a>
</p>

> **Release:** v18.42  
> **Technology:** Python · Web UI · Monitoring Agents · Encrypted Operations

### Quick navigation
[Overview](#overview) · [Features](#major-capabilities) · [Architecture](#system-architecture) · [Installation](#installation--startup) · [Security](#security) · [Roadmap](ROADMAP.md) · [Release](#download-current-release) · [Documentation](#documentation)

## Download Current Release

The current verified release is **v18.42**.

| Release Resource | Link |
| --- | --- |
| GitHub Release | [DPN Executive Control System v18.42](https://github.com/DPN-Technology/DPN-Executive-Control-System/releases/tag/v18.42) |
| Source archive | [`DPN-ECS-v18.42-source.zip`](https://github.com/DPN-Technology/DPN-Executive-Control-System/releases/download/v18.42/DPN-ECS-v18.42-source.zip) |
| SHA-256 checksums | [`SHA256SUMS.txt`](https://github.com/DPN-Technology/DPN-Executive-Control-System/releases/download/v18.42/SHA256SUMS.txt) |
| Release manifest | [`RELEASE_MANIFEST.txt`](https://github.com/DPN-Technology/DPN-Executive-Control-System/releases/download/v18.42/RELEASE_MANIFEST.txt) |
| Stable release branch | [`release/v18.42`](https://github.com/DPN-Technology/DPN-Executive-Control-System/tree/release/v18.42) |

> Release artifacts are generated from the verified release commit by the repository's controlled GitHub Actions release pipeline.

## Overview
DPN Executive Control System (DPN ECS) is a centralized operations and security command platform for managing DPN Technology infrastructure from one interface. It combines server and endpoint monitoring, remote agent control, RFID/door operations, CCTV visibility, alerting, audit records, company email, encrypted document management, inventory, integrations, and executive emergency controls.

The platform is designed to operate as an **Overall Control Server** on a dedicated management system or management network so critical infrastructure can still be monitored and controlled when production systems are degraded.

## Core Platform Areas

### Executive Command Center
The Command Center provides a consolidated operational picture including:
- Server and system health
- Agent status
- Active alerts
- Infrastructure warnings
- Door/security activity
- CCTV events
- Integration/webhook events
- Audit activity
- Section attention counters
- Emergency control actions

The current v18.42 code includes live monitoring-agent fixes, command handling, alert deduplication, section routing repairs, and performance work accumulated across the v18 release line.

### Servers & Systems
Managed assets can be classified and enriched with operational metadata.

Supported classifications include:
- Gateway
- Router
- Firewall
- Core switch
- Access switch
- Server
- Virtual machine
- Workstation
- Laptop
- CCTV NVR
- CCTV camera
- RFID controller
- Door reader
- UPS
- Printer
- VoIP system
- Wireless access point
- PC / general endpoint
- Management / Overall Control Server

Asset records can include:
- Hostname
- MAC address
- Operating system
- Location
- Owner
- Parent/upstream device
- Agent ID
- Role
- Operational status

### Monitoring Agents
DPN ECS includes agent software for monitored systems.

Agent capabilities include:
- Heartbeat/status reporting
- CPU/RAM/disk metrics
- Resource warnings
- Command polling
- Controlled network-isolation actions
- Agent authentication keys
- Windows scheduled-task installation
- Linux service deployment
- Connectivity-test tooling

Relevant files include:
- `agents/dpn_server_client_v10.py`
- `agents/server_monitor_agent.py`
- `AGENT_SETUP/`
- `installers/`

### Remote Command Control
The server-control layer can queue commands to connected agents and track execution state.

Supported operational concepts include:
- Queued commands
- Agent command polling
- Command history
- Command cancellation
- Server control from the Command Center
- High-risk command gating
- Audit records for control actions

Network isolation is intentionally **safe/log-only by default** unless an administrator explicitly enables the corresponding action on the target agent.

### Emergency Containment

#### Code Purple WAN / ISP Isolation
Code Purple can target systems identified as:
- Gateway
- Router
- Firewall

The action queues WAN-isolation commands only to eligible managed systems.

#### CEO Full Lockdown
The full-lockdown workflow can coordinate:
1. Managed RFID/security door lockdown
2. WAN isolation for gateway/router/firewall assets
3. Internal-network isolation for selected managed servers/endpoints
4. Purple-clearance audit logging
5. Critical alert creation

These controls are intended only for DPN-owned infrastructure and require careful agent-side configuration.

## RFID & Door Security
The security subsystem includes:
- RFID cards
- Door readers/controllers
- Door status
- Lock/unlock workflows
- Door events
- Access denials
- Door-controller simulation/examples
- RFID controller example firmware
- Audit hooks
- Clearance-aware access concepts

## CCTV Operations
CCTV functionality includes:
- CCTV/NVR inventory
- Camera status
- Event feeds
- CCTV alert visibility
- Command Center integration
- Section-level attention handling
- Integration with live control/navigation work introduced through the v18 series

## Alerts & Incident Visibility
DPN ECS tracks and surfaces operational alerts across infrastructure and physical security.

The v18 series includes work for:
- Duplicate-alert suppression
- Agent resource warnings
- Active-alert clearing
- Section attention counters
- CCTV alerts
- Server issues
- RFID/door issues
- Integration and webhook events

Clear/acknowledge workflows preserve audit history rather than silently deleting operational evidence.

## Advanced Audit Center
Audit records are designed to retain who performed an action and what changed.

Audit concepts include:
- Actor/user
- Role
- Clearance
- Server/system events
- Door/RFID actions
- CCTV events
- Executive Orders
- Emergency/ERT actions
- Command activity
- Integration activity
- Profile/security changes

Audit lifecycle states include:
- OPEN
- ACKNOWLEDGED
- ARCHIVED
- DELETED

Clearing attention marks records acknowledged rather than destroying the original history.

## Clearance & Permissions
The platform uses the DPN clearance model:
- **Level 4 — Purple**
- **Level 3 — Red**
- **Level 2 — Yellow**
- **Level 1 — Green**

Role and clearance are stored as separate concepts so a user's organizational role does not automatically imply unrestricted security access.

## Company Email
The internal email center includes:
- Inbox
- Sent
- Compose
- Message preview
- Message reader
- Search/filtering
- Priority handling
- Reply
- Forward
- Attachments
- Unread counters

Sensitive email content and attachments are covered by the application's encryption work introduced in later releases.

## Company Documents
The document subsystem provides:
- Company document browsing
- Document Explorer
- Folder organization
- Clearance controls
- Encrypted document storage
- Windows document-explorer integration work
- Route/navigation fixes retained from the v17/v18 release line

## Inventory & Asset Management
Inventory supports categories such as:
- Servers
- Networking
- Workstations
- CCTV
- RFID / Doors
- Power / UPS
- VoIP
- Storage
- Licenses
- Tools
- Merchandise
- Parts
- General

Asset fields include:
- Section
- Asset type
- Condition
- Criticality
- Cost/value
- Reorder level
- Last audit date
- Status
- Search/filter/sort controls

## Integrations & WatchTower
DPN ECS includes integration support for:
- DPN WatchTower
- Webhooks
- Discord webhooks
- API keys
- Integration status
- Webhook event feeds
- Editable connector settings

The WatchTower integration can be used to exchange monitoring/health data and operational events between the two systems.

## Security Architecture

Later ECS releases add or strengthen:
- Application-layer encryption
- Encrypted sensitive records
- Encrypted email bodies and attachments
- Encrypted document handling
- Encrypted backups
- Master-key management
- Password hashing
- Secrets/config separation
- High-risk control tokens
- Audit logging

Never commit live secrets or generated master keys to Git.

Review:
- `README_V16_ENCRYPTION.md`
- `README_V18_ADVANCED_ENCRYPTION.md`
- `.env.example`

## Recommended Deployment

```text
                ISP / WAN
                   |
             DPN Gateway
                   |
              DPN Router
                   |
             DPN Firewall
                   |
        DPN Production Network
          /      |       \
      Servers   PCs   Security Systems

      Separate Management Path
                   |
        DPN Overall Control Server
                   |
          Management VLAN/Switch
                   |
       Agents / RFID / CCTV / Network
```

The Overall Control Server should not depend on the same production systems it is expected to control during an incident.

## System Architecture

```mermaid
flowchart LR
  ECS[DPN ECS Overall Control Server] --> AGENTS[Server / Endpoint Agents]
  ECS --> RFID[RFID + Door Controllers]
  ECS --> CCTV[CCTV / NVR Visibility]
  ECS --> DOCS[Encrypted Company Documents]
  ECS --> MAIL[Company Email]
  ECS --> AUDIT[Audit + Alerts]
  WATCH[DPN WatchTower] <--> ECS
  AGENTS --> INFRA[Servers / PCs / Network Devices]
  ECS --> INTEGRATIONS[Webhooks + Integrations]
```

The diagram is a high-level map of the current repository architecture. Detailed implementation notes remain in the source and project documentation.

## Installation & Startup

### Windows
```bat
run.bat
```

### Linux / macOS
```bash
./run.sh
```

Then open:
```text
http://localhost:8080
```

`0.0.0.0` is a bind/listen address, not the browser address.

## Production Deployment
The repository includes:
- Windows run scripts
- Production run scripts
- Docker Compose
- Linux systemd service assets
- Agent installers
- Database backup/restore utilities
- Master-key generation/rotation tools

Before production:
1. Replace all bootstrap credentials and example agent keys.
2. Store master keys and secrets outside source control.
3. Put ECS behind HTTPS if accessed beyond a trusted local network.
4. Use a dedicated management host/VLAN where possible.
5. Enable high-risk network-isolation controls only on explicitly approved systems.
6. Test backup and restore before relying on the system operationally.

## Repository Layout

```text
backend/        Backend application modules
frontend/       Main web control center and assets
agents/         Server/endpoint agents and simulators
AGENT_SETUP/    Agent configuration and deployment helpers
installers/     Agent installers
deploy/         Service deployment assets
docs/           Controller examples and operational documentation
hooks/          Integration/webhook examples
server.py       Main server entry point
db_backup.py    Backup tooling
db_restore.py   Restore tooling
```

## Current Status
DPN ECS v18.42 is an actively developed private command-and-control platform. The repository preserves earlier compatibility/fix modules because they are part of the current upgrade and recovery history; they should not automatically be treated as dead code without regression testing.


## Project Status

| Item | Current State |
| --- | --- |
| Release | **v18.42** |
| Development | **Active** |
| Repository visibility | **Private** |
| Publisher | **DPN Technology** |
| Primary stack | Python · Web UI · Monitoring Agents · Encrypted Operations |
| Roadmap | [View ROADMAP.md](ROADMAP.md) |

## Documentation

- [`README_V18_42_LIVE_MONITORING_AGENTS_FIX.txt`](README_V18_42_LIVE_MONITORING_AGENTS_FIX.txt)
- [`README_V18_ADVANCED_ENCRYPTION.md`](README_V18_ADVANCED_ENCRYPTION.md)
- [`README_V15_DEPLOYMENT.md`](README_V15_DEPLOYMENT.md)
- [`README_V17_COMPANY_DOCUMENTS.md`](README_V17_COMPANY_DOCUMENTS.md)
- [`AGENT_SETUP/README_AGENT_MONITOR_SETUP.txt`](AGENT_SETUP/README_AGENT_MONITOR_SETUP.txt)

## Development Standards

- Keep live credentials, keys, databases, backups, and private operational data out of Git.
- Update version metadata and documentation together.
- Add or update regression tests when fixing production defects.
- Preserve compatibility code until replacement behavior is verified.
- Document demo/reconstruction behavior separately from production/historical claims.

---

<p align="center"><strong>DPN Technology</strong><br>Developing connected systems, software, operations platforms, and simulation technology.</p>
