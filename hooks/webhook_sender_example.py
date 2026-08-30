import json, os, urllib.request
DPN_SERVER_URL=os.environ.get('DPN_SERVER_URL','http://127.0.0.1:8080')
DPN_AGENT_KEY=os.environ.get('DPN_AGENT_KEY','DPN-AGENT-CHANGE-ME')
payload={'type':'backup','severity':'High','title':'Backup Failed','message':'DPN-118 nightly backup failed'}
req=urllib.request.Request(DPN_SERVER_URL.rstrip()+'/api/webhook/backup', data=json.dumps(payload).encode(), headers={'Content-Type':'application/json','X-DPN-Agent-Key':DPN_AGENT_KEY}, method='POST')
print(urllib.request.urlopen(req).read().decode())
