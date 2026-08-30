import os, sys, shutil, time
ROOT=os.path.dirname(os.path.abspath(__file__))
DATA_DIR=os.environ.get('DPN_DATA_DIR', os.path.join(ROOT,'data'))
DB_PATH=os.environ.get('DPN_DB', os.path.join(DATA_DIR,'dpn_control.db'))
if len(sys.argv)<2:
    raise SystemExit('Usage: python db_restore.py path_to_backup.db')
backup=sys.argv[1]
if not os.path.exists(backup):
    raise SystemExit(f'Backup not found: {backup}')
os.makedirs(DATA_DIR, exist_ok=True)
if os.path.exists(DB_PATH):
    safety=DB_PATH+'.before_restore_'+time.strftime('%Y%m%d_%H%M%S')
    shutil.copy2(DB_PATH, safety)
    print('Safety copy:', safety)
shutil.copy2(backup, DB_PATH)
print('Restored:', DB_PATH)
