@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

net session >nul 2>&1
if errorlevel 1 (
  echo Run this file as Administrator.
  pause
  exit /b 1
)

if not exist agent-config.env (
  echo Missing agent-config.env
  echo Copy agent-config.example.env to agent-config.env and edit it first.
  pause
  exit /b 1
)

set TASKNAME=DPN Server Monitor Agent
set RUNBAT=%CD%\run-agent-windows.bat

schtasks /Create /TN "%TASKNAME%" /SC ONSTART /RL HIGHEST /TR "\"%RUNBAT%\"" /F
if errorlevel 1 (
  echo Failed to create startup task.
  pause
  exit /b 1
)

echo Created startup task: %TASKNAME%
echo Starting task now...
schtasks /Run /TN "%TASKNAME%"
echo Done.
pause
