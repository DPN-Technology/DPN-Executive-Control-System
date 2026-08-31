# DPN Executive Control System Architecture

## Purpose

DPN Executive Control System (ECS) is the executive operations and control plane for DPN Technology. It centralizes infrastructure visibility, administrative actions, access/security events, alerts, documents, audit history, and integration with monitoring services such as DPN WatchTower.

## High-level architecture

```mermaid
flowchart LR
  USER[Authorized Executive / Administrator] --> UI[ECS Dashboard]
  UI --> API[ECS Application / API Layer]
  API --> AUTH[Authentication + Role/Clearance Controls]
  API --> AUDIT[Audit / Event History]
  API --> DOCS[Documents + Clearance Controls]
  API --> SERVERS[Server / Terminal Control]
  API --> ACCESS[Door / RFID / Security Events]
  API --> ALERTS[Alerts + Incident Workflows]
  API <--> WATCH[DPN WatchTower]
  SERVERS <--> AGENTS[Managed Agents / Infrastructure]
  API --> DATA[(Protected ECS State)]
```

## Logical layers

### Presentation layer
The dashboard is the primary operator interface. It should remain a thin presentation layer and avoid storing privileged secrets in browser-visible code.

### Application/API layer
Business rules, validation, command routing, document operations, integration logic, and administrative workflows belong in the application/API layer.

### Identity and authorization
Roles and DPN clearance are separate concepts. Authorization decisions should verify both the user's application permissions and any clearance requirement for the requested operation.

### Infrastructure control
Server and terminal actions should be routed through explicit, auditable command paths. High-risk actions should require stronger authorization and leave a permanent audit trail.

### Security and access events
Door, RFID, alert, ERT, executive-order, and other security-sensitive activity should be normalized into traceable event records.

### WatchTower integration
WatchTower is an independent monitoring service. ECS consumes monitoring/incident information and may exchange authorized commands or asset/status data through authenticated integration endpoints.

## Security boundaries

- Browser/client code is not a trusted security boundary.
- Server-side authorization must protect every privileged operation.
- Integration credentials and signing secrets must remain outside source control.
- Commands affecting infrastructure must be validated, logged, and attributable to an actor.
- Documents and access events must honor role/clearance constraints.
- Production state, keys, credentials, and private logs must never be committed to Git.

## Reliability principles

- Fail closed for privileged operations when authorization state is uncertain.
- Treat agent/terminal connectivity as asynchronous and potentially unreliable.
- Commands should have explicit states such as queued, delivered, running, completed, failed, or cancelled.
- Avoid duplicate alert/event ingestion through stable identifiers or idempotency controls.
- Preserve audit history across normal upgrades.

## Integration contract

Integrations should document endpoint, authentication method, expected payload, timeout/retry behavior, idempotency expectations, and audit behavior. Changes that break WatchTower or agent compatibility should be versioned and documented before release.

## Architecture change checklist

Before merging a structural change, verify security impact, backward compatibility, data migration/recovery, audit coverage, failure behavior, monitoring impact, and documentation updates.
