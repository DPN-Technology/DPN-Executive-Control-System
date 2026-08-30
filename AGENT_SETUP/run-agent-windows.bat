@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

if not exist agent-config.env (
  echo Missing agent-config.env
  echo Copy agent-config.example.env to agent-config.env and edit it first.
  pause
  exit /b 1
)

for /f "usebackq tokens=1,* delims==" %%A in ("agent-config.env") do (
  if not "%%A"=="" if not "%%A:~0,1"=="#" set "%%A=%%B"
)

if "%DPN_CONTROL_URL%"=="" set DPN_CONTROL_URL=http://localhost:8080
if "%DPN_AGENT_ID%"=="" set DPN_AGENT_ID=%COMPUTERNAME%
if "%DPN_AGENT_INTERVAL%"=="" set DPN_AGENT_INTERVAL=5

where python >nul 2>nul
if errorlevel 1 (
  echo Python is not installed or not in PATH.
  echo Install Python 3, then run this again.
  pause
  exit /b 1
)

echo Starting DPN Server Agent...
echo ECS URL: %DPN_CONTROL_URL%
echo Agent ID: %DPN_AGENT_ID%
echo Interval: %DPN_AGENT_INTERVAL% seconds

echo.
python ..\agents\dpn_server_client_v10.py --server "%DPN_CONTROL_URL%" --agent-id "%DPN_AGENT_ID%" --key "%DPN_AGENT_API_KEY%" --interval %DPN_AGENT_INTERVAL%
pause
