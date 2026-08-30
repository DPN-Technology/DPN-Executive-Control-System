import sqlite3
import server

server.init_db()
conn=sqlite3.connect(server.DB_PATH)
conn.row_factory=sqlite3.Row
updated_emails=0
updated_atts=0
for r in conn.execute('SELECT id, body FROM emails').fetchall():
    body=r['body'] or ''
    if body and not str(body).startswith('DPNENCv1:'):
        conn.execute('UPDATE emails SET body=?, encrypted=1 WHERE id=?',(server.encrypt_text(body), r['id']))
        updated_emails += 1
for r in conn.execute('SELECT id, data_base64 FROM email_attachments').fetchall():
    data=r['data_base64'] or ''
    if data and not str(data).startswith('DPNENCv1:'):
        conn.execute('UPDATE email_attachments SET data_base64=?, encrypted=1 WHERE id=?',(server.encrypt_text(data), r['id']))
        updated_atts += 1
conn.commit()
conn.close()
print(f'Encrypted {updated_emails} email bodies and {updated_atts} attachment payloads.')
