import os, sqlite3
ROOT=os.path.dirname(os.path.abspath(__file__))
DB=os.environ.get('DPN_DB', os.path.join(ROOT,'data','dpn_control.db'))
conn=sqlite3.connect(DB)
cur=conn.cursor()
cur.execute("""UPDATE alerts SET status='Closed', attention_cleared=1, message=COALESCE(message,'') || ' | Closed by duplicate cleanup.'
WHERE id IN (
  SELECT old.id FROM alerts old
  JOIN alerts newer ON COALESCE(LOWER(old.source),'')=COALESCE(LOWER(newer.source),'')
   AND COALESCE(LOWER(old.title),'')=COALESCE(LOWER(newer.title),'')
   AND COALESCE(LOWER(old.severity),'')=COALESCE(LOWER(newer.severity),'')
   AND newer.id > old.id
  WHERE old.status != 'Closed' AND newer.status != 'Closed'
)""")
conn.commit()
print(f'Closed duplicate active alerts: {cur.rowcount}')
conn.close()
