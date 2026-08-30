@echo off
set /p SERVER=Enter DPN Control URL (example http://192.168.1.50:8080): 
set /p AGENT=Enter Agent ID / Server Name (example DPN-118): 
set /p KEY=Enter Agent API Key: 
python agents\dpn_server_client_v10.py --server %SERVER% --agent-id %AGENT% --key %KEY%
pause
