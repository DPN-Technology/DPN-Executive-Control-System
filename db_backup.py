import os, sqlite3, time, shutil
ROOT=os.path.dirname(os.path.abspath(__file__))
DATA_DIR=os.environ.get('DPN_DATA_DIR', os.path.join(ROOT,'data'))
DB_PATH=os.environ.get('DPN_DB', os.path.join(DATA_DIR,'dpn_control.db'))
BACKUP_DIR=os.environ.get('DPN_BACKUP_DIR', os.path.join(DATA_DIR,'backups'))
os.makedirs(BACKUP_DIR, exist_ok=True)
stamp=time.strftime('%Y%m%d_%H%M%S')
out=os.path.join(BACKUP_DIR, f'dpn_control_backup_{stamp}.db')
if not os.path.exists(DB_PATH):
    raise SystemExit(f'Database not found: {DB_PATH}')
# Online-safe SQLite backup API
src=sqlite3.connect(DB_PATH)
dst=sqlite3.connect(out)
src.backup(dst)
dst.close(); src.close()
print(out)
