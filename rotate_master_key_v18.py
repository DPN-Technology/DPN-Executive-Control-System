import os, shutil, secrets, time
import server


def main():
    server.init_db()
    # Load plaintext values using the current key before rotation.
    captured=[]
    conn=server.db(); c=conn.cursor()
    for table, cols in server.ENCRYPTED_COLUMNS.items():
        table_cols=[r[1] for r in c.execute(f'PRAGMA table_info({table})').fetchall()]
        if 'id' not in table_cols: continue
        for col in cols:
            if col not in table_cols: continue
            for rid,val in c.execute(f'SELECT id,{col} FROM {table} WHERE {col} IS NOT NULL AND {col}!=""').fetchall():
                captured.append((table,col,rid,server.decrypt_text(val)))
    conn.close()

    old_file=server.MASTER_KEY_FILE
    backup=old_file + '.backup_' + time.strftime('%Y%m%d_%H%M%S')
    if os.path.exists(old_file): shutil.copy2(old_file, backup)
    new_key=('DPN-ECS-V18-' + secrets.token_urlsafe(64)).encode('utf-8')
    os.makedirs(os.path.dirname(old_file), exist_ok=True)
    with open(old_file,'wb') as f: f.write(new_key)
    server.MASTER_KEY=new_key

    conn=server.db(); c=conn.cursor(); changed=0
    for table,col,rid,plain in captured:
        c.execute(f'UPDATE {table} SET {col}=? WHERE id=?',(server.encrypt_text(plain, table+'.'+col),rid)); changed+=1
    conn.commit(); conn.close()
    print('V18 key rotation complete.')
    print('Re-encrypted values:', changed)
    print('Old key backup:', backup)
    print('New master key file:', old_file)

if __name__ == '__main__':
    main()
