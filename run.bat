@echo off
setlocal
cd /d "%~dp0"
title DPN ECS Secure Launcher
if "%PORT%"=="" set PORT=8080
if "%HOST%"=="" set HOST=0.0.0.0

if not exist data mkdir data
if not exist data\backups mkdir data\backups
if not exist data\security mkdir data\security
if "%DPN_DATA_DIR%"=="" set DPN_DATA_DIR=%cd%\data
if "%DPN_DB%"=="" set DPN_DB=%cd%\data\dpn_control.db
if "%DPN_BACKUP_DIR%"=="" set DPN_BACKUP_DIR=%cd%\data\backups
if "%DPN_SECURITY_DIR%"=="" set DPN_SECURITY_DIR=%cd%\data\security

echo Starting DPN ECS through secure startup validation...
echo.
echo DO NOT open 0.0.0.0 in your browser.
echo Open this computer: http://localhost:%PORT%
echo Open from another PC: use this PC's IPv4 address, example http://192.168.1.50:%PORT%
echo.
echo Closing old server on port %PORT% if one is running...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :%PORT% ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>nul

timeout /t 1 /nobreak >nul
where python >nul 2>nul
if %errorlevel%==0 (
  python -B secure_start.py
) else (
  py -B secure_start.py
)
pause
