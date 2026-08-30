# DPN ECS v16 Encryption Secure

## What v16 adds

v16 adds application-layer encryption and stronger password storage to the DPN Executive Control System.

Protected areas:

- Email message bodies are encrypted before being stored in SQL.
- Email attachment payloads are encrypted before being stored in SQL.
- Encrypted JSON backup export is available at `/api/backup/encrypted`.
- New passwords are stored with PBKDF2-SHA256 instead of plain SHA256.
- Legacy v15 passwords still work, then upgrade when changed in Settings.
- Master key is generated automatically in `data/security/master.key` if `DPN_MASTER_KEY` is not provided.
- Security initialization is logged in the `security_events` table.

## Critical production warning

Back up the master key. If the master key is lost, encrypted email bodies and attachments cannot be recovered.

Default key location:

```text
data/security/master.key
```

Recommended production setup:

```text
DPN_MASTER_KEY=<long-random-secret>
```

or move key material outside the application folder:

```text
DPN_SECURITY_DIR=C:\DPN-Control-Server\secure
```

## Recommended deployment security

- Do not expose port 8080 directly to the public internet.
- Access through LAN, management VLAN, or VPN only.
- Use HTTPS with Caddy, Nginx, or a trusted reverse proxy.
- Change all default passwords.
- Rotate the agent API key before production.
- Back up `data/`, `uploads/`, `logs/`, and `data/security/master.key`.

## Encrypted backup

After logging in with Purple/CEO access, use:

```text
http://SERVER-IP:8080/api/backup/encrypted
```

The response contains an encrypted `payload` field. Keep the same master key to restore/read it.

## Legacy data

Existing plaintext email bodies/attachments from older builds remain readable. New messages are encrypted automatically. To encrypt old stored messages, run:

```bat
python encrypt_existing_data.py
```

or on Linux/macOS:

```bash
python3 encrypt_existing_data.py
```
