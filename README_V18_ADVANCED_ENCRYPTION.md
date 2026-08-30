# DPN ECS v18 — Advanced Encryption Secure Build

## What v18 adds

DPN ECS v18 adds application-wide sensitive-data encryption using the `DPNENCv2` envelope format.

Encrypted areas include:

- Company document file contents
- Company document descriptions/tags
- Email message bodies
- Email attachments
- Encrypted backups
- Integration API keys
- Server API keys
- Command results
- CCTV stream URLs and event notes
- Webhook payloads
- Inventory serials and notes
- Audit log details

The program intentionally leaves required routing/search metadata such as IDs, statuses, folder IDs, clearance labels, timestamps, and usernames readable so the application can still filter, route, and enforce permissions.

## Master key

The encryption key is stored at:

```text
data/security/master.key
```

A generated key for this package is included in:

```text
SECURITY_KEY_DPN_ECS_V18.txt
```

Copy only the key value into `data/security/master.key` on the production server.

## Important warning

If the master key is lost, encrypted records cannot be recovered. Back up the key offline and restrict access to Purple Clearance only.

## Migration

To encrypt existing plaintext sensitive fields:

```bash
python encrypt_all_existing_data_v18.py
```

The server also runs this migration automatically on startup.

## Key rotation

To rotate the master key and re-encrypt protected data:

```bash
python rotate_master_key_v18.py
```

The old key is backed up with a timestamp. Store it securely until you verify the new key works.

## Security status endpoint

CEO/Purple users can check encryption status here:

```text
/api/security/status
```

## Production recommendations

- Run behind HTTPS using Caddy, Nginx, or a reverse proxy.
- Do not expose port 8080 directly to the public internet.
- Back up `data/`, `uploads/`, and `data/security/master.key`.
- Restrict the control server to a management VLAN or VPN.
- Rotate `DPN_AGENT_API_KEY` before production.
