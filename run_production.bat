@echo off
setlocal
cd /d "%~dp0"
if not exist data mkdir data
if not exist data\backups mkdir data\backups
set HOST=0.0.0.0
set PORT=8080
set DPN_DATA_DIR=%cd%\data
set DPN_DB=%cd%\data\dpn_control.db
set DPN_BACKUP_DIR=%cd%\data\backups

echo Production bind: %HOST%:%PORT%
echo Browser local URL: http://localhost:%PORT%
echo LAN URL: http://YOUR-SERVER-IP:%PORT%
echo 0.0.0.0 is a bind/listen address, not a browser address.
python -B server.py
pause
