# Security Policy

## Supported Versions

DPN Technology supports the current release line on `main`. Older migration/fix modules may remain for compatibility and recovery, but new security fixes should target the current release first.

## Reporting a Security Issue

Do **not** submit active credentials, master keys, agent keys, API tokens, exploit payloads, private network details, employee information, email content, door-access data, CCTV data, or other sensitive information in a normal GitHub issue.

Use GitHub private vulnerability reporting if enabled or an established private DPN Technology security/administrative channel.

Include:
- Affected ECS version
- Affected module/agent
- Security impact
- Reproduction steps without live secrets
- Whether credentials or operational systems may be exposed
- Recommended containment, if known

## Never Commit

- `.env` files
- Generated encryption/master keys
- First-run credential files
- Live ECS databases or encrypted data stores
- Encrypted/unencrypted backups
- Real agent API keys
- HMAC secrets
- SMTP/email passwords
- Webhook secrets
- RFID credentials
- Private CCTV URLs/credentials
- Production network configuration containing sensitive addressing or credentials

## High-Risk Controls

Network isolation, door lockdown, and other emergency actions must remain explicitly enabled/configured on approved DPN-owned systems. CI and tests must never execute real isolation or lockdown commands against production infrastructure.

## Key Rotation and Recovery

Security-sensitive releases should include tested backup/recovery and key-rotation guidance before production rollout.
