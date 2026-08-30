@echo off
cd /d "%~dp0"
echo Closing stale generic Agent Resource Warning alerts...
python clear_agent_resource_warnings.py
pause
