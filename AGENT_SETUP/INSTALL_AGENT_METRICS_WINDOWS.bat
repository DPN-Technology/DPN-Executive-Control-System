@echo off
cd /d "%~dp0.."
echo Installing Python metrics dependency psutil...
python -m pip install --upgrade pip
python -m pip install psutil
pause
