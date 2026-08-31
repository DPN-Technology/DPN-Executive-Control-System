# Contributing to DPN Executive Control System

DPN ECS is a security-sensitive command-and-control platform. Changes must preserve auditability, permission boundaries, agent compatibility, and safe defaults.

## Preferred Workflow

1. Branch from `main`.
2. Make a focused change.
3. Add regression coverage or a repeatable validation step.
4. Run CI/static validation.
5. Update version/security/deployment documentation when behavior changes.
6. Open a pull request and complete the checklist.
7. Merge only after required checks pass.

## Local Validation

Install Python dependencies:

```bash
python -m pip install -r requirements.txt
```

Compile server/agent code:

```bash
python -m compileall -q backend agents server.py db_backup.py db_restore.py
```

Validate frontend JavaScript with Node:

```bash
find frontend -maxdepth 1 -type f -name "*.js" -print0 | xargs -0 -n1 node --check
```

## High-Risk Areas

Extra review is required for:
- Authentication/session handling
- Role/clearance authorization
- Encryption/key rotation
- Agent authentication
- Remote commands
- WAN/LAN isolation
- RFID/door control
- CCTV integrations
- Company email
- Company Documents
- Audit lifecycle
- WatchTower/webhook integrations
- Backup/restore
- Deployment/network configuration

## Safe Defaults

Remote isolation and other disruptive actions must remain safe/log-only unless explicitly enabled on the target DPN-owned system.

## Security

Follow `SECURITY.md`. Never place production credentials or live operational datasets in commits, issues, logs, or test fixtures.
