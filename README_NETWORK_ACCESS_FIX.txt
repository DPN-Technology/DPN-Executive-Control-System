DPN ECS v15.1 Network Access Fix

Important:
0.0.0.0 is a bind/listen address. It tells the server to accept connections on every network interface.
Do not type http://0.0.0.0:8080 in your browser.

Use one of these instead:
- Same computer: http://localhost:8080
- Same computer: http://127.0.0.1:8080
- Another computer on your LAN: http://YOUR-SERVER-IP:8080

Windows firewall:
If another computer cannot connect, allow Python or port 8080 through Windows Defender Firewall.
PowerShell as Administrator:
  New-NetFirewallRule -DisplayName "DPN ECS 8080" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8080

To find your server IP on Windows, run FIND_SERVER_IP_WINDOWS.bat or run ipconfig and look for IPv4 Address.
