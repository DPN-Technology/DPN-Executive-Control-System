"""DPN RFID Door Controller Simulator
Use this for testing before connecting real ESP32/Arduino/Raspberry Pi door hardware.
"""
import json, os, urllib.request
DPN_SERVER_URL=os.environ.get('DPN_SERVER_URL','http://127.0.0.1:8080')
DPN_AGENT_KEY=os.environ.get('DPN_AGENT_KEY','DPN-AGENT-CHANGE-ME')

def scan(card_uid, door_id):
    payload={'card_uid':card_uid,'door_id':int(door_id)}
    req=urllib.request.Request(DPN_SERVER_URL.rstrip()+'/api/rfid/scan', data=json.dumps(payload).encode(), headers={'Content-Type':'application/json','X-DPN-Agent-Key':DPN_AGENT_KEY}, method='POST')
    with urllib.request.urlopen(req, timeout=10) as r: print(r.read().decode())

print('DPN RFID simulator. Example card: DPN-RFID-CEO-0118, door: 2')
while True:
    card=input('Card UID: ').strip()
    door=input('Door ID: ').strip()
    scan(card, door)
