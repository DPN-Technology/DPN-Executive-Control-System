NETWORK ACCESS NOTE:
0.0.0.0 is only the listen/bind address. Open http://localhost:8080 on the server, or http://YOUR-SERVER-IP:8080 from another computer.

# DPN Executive Control System Enterprise v15

This build is prepared for persistent SQL storage and 24/7 deployment.

## What changed in v15

- All program data is stored in SQLite under `data/dpn_control.db` by default.
- Database uses WAL mode for better 24/7 reliability.
- Added production indexes for faster dashboards, audit logs, email, inventory, CCTV, RFID, and server monitoring.
- Added `/api/health` health-check endpoint.
- Added database backup and restore utilities.
- Added Linux `systemd` service files.
- Added Windows service deployment notes using NSSM.
- Added `.env.example` for production configuration.
- Added `database_schema.sql` for audit/review of all SQL tables.

## Stored SQL modules

The database stores users, clearances, servers/systems, monitoring data, agents, queued commands, RFID cards, RFID door permissions, doors, door events, inventory sections/items, emails, attachments, alerts, audit logs, webhooks, CCTV cameras/events, integrations, settings, and section clear history.

## Run locally

Windows:

```bat
run_production.bat
```

Linux/macOS:

```bash
./run_production.sh
```

Open:

```text
http://localhost:8080
```

## Production environment variables

Copy `.env.example` and set strong values:

```text
HOST=0.0.0.0
PORT=8080
DPN_DATA_DIR=./data
DPN_DB=./data/dpn_control.db
DPN_BACKUP_DIR=./data/backups
DPN_CEO_BOOT_CODE=CHANGE_THIS_BEFORE_FIRST_RUN
DPN_AGENT_API_KEY=CHANGE-THIS-AGENT-KEY
```

## Health check

```text
http://localhost:8080/api/health
```

## Backup database

```bash
python db_backup.py
```

Backups are saved to `data/backups/`.

## Restore database

Stop the app first, then run:

```bash
python db_restore.py data/backups/dpn_control_backup_YYYYMMDD_HHMMSS.db
```

A safety copy of the current database is created before restore.

## Linux 24/7 service

From the extracted app folder:

```bash
sudo ./deploy/install_linux_service.sh
```

Useful commands:

```bash
sudo systemctl status dpn-ecs
sudo systemctl restart dpn-ecs
sudo journalctl -u dpn-ecs -f
```

## Windows 24/7 service

Use `deploy/windows_nssm_service_notes.txt`.

## Database location

Default: `data/dpn_control.db`

Set `DPN_DB` to move it, for example `C:\DPN-ECS\data\dpn_control.db` or `/opt/dpn-ecs/data/dpn_control.db`.

## Production recommendation

Run the ECS app on the isolated Overall Control Server, not on the same server being monitored. Keep this server on the management network with access to monitored agents, RFID controllers, CCTV/NVR APIs, and gateway/router control hooks.
