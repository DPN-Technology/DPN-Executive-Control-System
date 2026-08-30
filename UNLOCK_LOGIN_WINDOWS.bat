@echo off
cd /d "%~dp0"
echo Clearing DPN ECS failed login counters and lockouts...
python unlock_login.py
echo Done. Now restart ECS with run.bat.
pause
