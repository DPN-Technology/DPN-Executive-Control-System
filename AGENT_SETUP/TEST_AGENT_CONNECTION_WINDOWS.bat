@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
if not exist agent-config.env (
  echo Missing agent-config.env
  pause
  exit /b 1
)
for /f "usebackq tokens=1,* delims==" %%A in ("agent-config.env") do (
  if not "%%A"=="" if not "%%A:~0,1"=="#" set "%%A=%%B"
)
echo Testing ECS connection...
echo URL: %DPN_CONTROL_URL%/api/agent/register
echo Agent ID: %DPN_AGENT_ID%
python -c "import json,urllib.request,os,socket; url=os.environ.get('DPN_CONTROL_URL').rstrip('/')+'/api/agent/register'; key=os.environ.get('DPN_AGENT_API_KEY'); aid=os.environ.get('DPN_AGENT_ID') or socket.gethostname(); data=json.dumps({'agent_id':aid,'hostname':socket.gethostname(),'ip':'test','os':'windows','version':'test'}).encode(); req=urllib.request.Request(url,data=data,headers={'Content-Type':'application/json','X-DPN-Agent-Key':key},method='POST'); print(urllib.request.urlopen(req,timeout=10).read().decode())"
pause
