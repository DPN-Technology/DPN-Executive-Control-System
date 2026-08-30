@echo off
net session >nul 2>&1
if errorlevel 1 (
  echo Run this file as Administrator.
  pause
  exit /b 1
)
schtasks /Delete /TN "DPN Server Monitor Agent" /F
pause
