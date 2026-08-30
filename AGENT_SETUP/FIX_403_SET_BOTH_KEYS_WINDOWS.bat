@echo off
setlocal
cd /d "%~dp0\.."
echo This will force the ECS .env and AGENT_SETUP\agent-config.env to the same known key.
echo.
set KEY=DPN-AGENT-KEY-CHANGE-ME-2026
> .env echo DPN_AGENT_API_KEY=%KEY%
cd /d "%~dp0"
powershell -NoProfile -Command "$p='agent-config.env'; $lines=Get-Content $p; $lines=$lines | %% { if($_ -match '^DPN_AGENT_API_KEY=') {'DPN_AGENT_API_KEY=%KEY%'} else {$_} }; Set-Content -Path $p -Value $lines -Encoding ascii"
echo Done. Now close every ECS window, run run.bat again, then run TEST_AGENT_CONNECTION_WINDOWS.bat.
pause
