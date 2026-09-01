import os
import sqlite3
import tempfile
import unittest
from pathlib import Path

import db_restore


class DatabaseRestoreTests(unittest.TestCase):
    def _make_db(self, path, value):
        conn = sqlite3.connect(path)
        try:
            conn.execute('CREATE TABLE state (value TEXT NOT NULL)')
            conn.execute('INSERT INTO state(value) VALUES (?)', (value,))
            conn.commit()
        finally:
            conn.close()

    def _read_value(self, path):
        conn = sqlite3.connect(path)
        try:
            return conn.execute('SELECT value FROM state').fetchone()[0]
        finally:
            conn.close()

    def test_valid_restore_replaces_database_and_keeps_safety_copy(self):
        with tempfile.TemporaryDirectory() as root:
            root = Path(root)
            live = root / 'live.db'
            backup = root / 'backup.db'
            self._make_db(live, 'before')
            self._make_db(backup, 'after')

            safety = db_restore.restore_database(str(backup), str(live), str(root))

            self.assertEqual(self._read_value(live), 'after')
            self.assertIsNotNone(safety)
            self.assertTrue(os.path.exists(safety))
            self.assertEqual(self._read_value(safety), 'before')
            self.assertFalse(any(p.name.startswith('.dpn_restore_') for p in root.iterdir()))

    def test_invalid_backup_fails_closed_without_touching_live_database(self):
        with tempfile.TemporaryDirectory() as root:
            root = Path(root)
            live = root / 'live.db'
            backup = root / 'invalid.db'
            self._make_db(live, 'original')
            backup.write_bytes(b'not a sqlite database')

            with self.assertRaises((sqlite3.DatabaseError, ValueError)):
                db_restore.restore_database(str(backup), str(live), str(root))

            self.assertEqual(self._read_value(live), 'original')
            self.assertFalse(any('.before_restore_' in p.name for p in root.iterdir()))
            self.assertFalse(any(p.name.startswith('.dpn_restore_') for p in root.iterdir()))


if __name__ == '__main__':
    unittest.main()
