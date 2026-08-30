@echo off
setlocal
cd /d "%~dp0"
title DPN ECS Enterprise v18.30 Section Navigation Restore Fix
set PORT=8080
set HOST=0.0.0.0

if not exist data mkdir data
if not exist data\backups mkdir data\backups
set DPN_DATA_DIR=%cd%\data
set DPN_DB=%cd%\data\dpn_control.db
set DPN_BACKUP_DIR=%cd%\data\backups

echo Starting DPN ECS on all network interfaces...
echo.
echo DO NOT open 0.0.0.0 in your browser.
echo Open this computer: http://localhost:%PORT%
echo Open from another PC: use this PC's IPv4 address, example http://192.168.1.50:%PORT%
echo.
echo Closing old server on port %PORT% if one is running...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :%PORT% ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>nul

timeout /t 1 /nobreak >nul
start "" http://localhost:%PORT%/control.html?v=18.30-section-nav-restore
where python >nul 2>nul
if %errorlevel%==0 (
  python -B server.py
) else (
  py -B server.py
)
pause
