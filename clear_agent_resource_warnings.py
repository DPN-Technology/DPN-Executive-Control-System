import sqlite3, os
paths=[os.path.join(os.getcwd(),'data','dpn_control.db'), os.path.join(os.getcwd(),'dpn_control.db')]
for dbpath in paths:
    if os.path.exists(dbpath):
        con=sqlite3.connect(dbpath)
        cur=con.cursor()
        cur.execute('UPDATE alerts SET status="Closed", attention_cleared=1, message=COALESCE(message,"") || " | Manually closed by v18.21 cleanup." WHERE status != "Closed" AND title IN ("Agent Resource Warning","Agent Resource Alert")')
        print(f'{dbpath}: closed {cur.rowcount} stale warning(s)')
        con.commit(); con.close()
