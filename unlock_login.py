import sqlite3, os
for db in [r"data\dpn_control.db", r"dpn_control.db"]:
    if os.path.exists(db):
        con=sqlite3.connect(db)
        cur=con.cursor()
        try:
            cur.execute("UPDATE users SET login_failed_count=0, locked_until='', last_failed_login='' WHERE 1=1")
            con.commit()
            print("Unlocked users in", db)
        except Exception as e:
            print("Could not update", db, e)
        con.close()
