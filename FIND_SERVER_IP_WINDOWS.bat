@echo off
echo Your usable LAN IPv4 addresses are below. Open http://ADDRESS:8080 from another computer.
echo.
ipconfig | findstr /R /C:"IPv4 Address"
pause
