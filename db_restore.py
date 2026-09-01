import os
import shutil
import sqlite3
import sys
import tempfile
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.environ.get('DPN_DATA_DIR', os.path.join(ROOT, 'data'))
DB_PATH = os.environ.get('DPN_DB', os.path.join(DATA_DIR, 'dpn_control.db'))


def validate_sqlite(path):
    conn = sqlite3.connect(path)
    try:
        row = conn.execute('PRAGMA quick_check').fetchone()
        return bool(row and row[0] == 'ok')
    finally:
        conn.close()


def restore_database(backup, db_path=DB_PATH, data_dir=DATA_DIR):
    if not os.path.isfile(backup):
        raise FileNotFoundError(f'Backup not found: {backup}')

    os.makedirs(data_dir, exist_ok=True)
    fd, staged = tempfile.mkstemp(prefix='.dpn_restore_', suffix='.db', dir=data_dir)
    os.close(fd)
    safety = None
    try:
        shutil.copy2(backup, staged)
        if not validate_sqlite(staged):
            raise ValueError('Backup failed SQLite integrity validation')

        if os.path.exists(db_path):
            safety = db_path + '.before_restore_' + time.strftime('%Y%m%d_%H%M%S')
            shutil.copy2(db_path, safety)

        os.replace(staged, db_path)
        staged = None
        return safety
    finally:
        if staged and os.path.exists(staged):
            os.remove(staged)


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    if not argv:
        raise SystemExit('Usage: python db_restore.py path_to_backup.db')
    backup = argv[0]
    try:
        safety = restore_database(backup)
    except (FileNotFoundError, sqlite3.DatabaseError, ValueError) as exc:
        raise SystemExit(str(exc)) from exc
    if safety:
        print('Safety copy:', safety)
    print('Restored:', DB_PATH)


if __name__ == '__main__':
    main()
