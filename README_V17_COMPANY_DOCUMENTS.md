# DPN ECS v17 — Company Documents Secure Library

## Added
- New **Company Documents** section in the left navigation.
- Upload company files for employee download.
- Documents are separated by clearance level: Green, Yellow, Red, Purple.
- Users only see/download documents at or below their clearance level.
- CEO/Purple users can upload and delete documents.
- Files are stored encrypted through the existing v16 master-key encryption layer.
- Document upload, download, and delete actions are written to the audit log.

## Document Fields
Each document stores:
- Title
- Category / Department
- Version
- Required Clearance
- Description
- Filename
- MIME type
- File size
- Uploaded by
- Uploaded date
- Encrypted file content
- Status

## Important Security Note
Back up this file after first run:

```text
data/security/master.key
```

If the master key is lost, encrypted emails, attachments, backups, and company documents cannot be recovered.

## Access Rules
- Green users can view Green documents.
- Yellow users can view Green and Yellow documents.
- Red users can view Green, Yellow, and Red documents.
- Purple users/CEO can view all documents.

## Deployment
Run as before:

```bat
run.bat
```

Then open:

```text
http://localhost:8080
```

From another computer on the network, use the server IP address instead of `0.0.0.0`.
