import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import secure_start


class SecureStartupTests(unittest.TestCase):
    def test_rejects_known_weak_defaults(self):
        with tempfile.TemporaryDirectory() as td:
            env_file = Path(td) / '.env'
            env_file.write_text(
                'DPN_CEO_BOOT_CODE=admin\n'
                'DPN_COO_BOOT_CODE=changeme\n'
                'DPN_AGENT_API_KEY=DPN-AGENT-CHANGE-ME\n',
                encoding='utf-8'
            )
            with mock.patch.object(secure_start, 'ENV_FILE', env_file), mock.patch.dict(os.environ, {}, clear=True):
                with self.assertRaises(SystemExit):
                    secure_start.validate_security_env()

    def test_accepts_strong_explicit_values(self):
        with tempfile.TemporaryDirectory() as td:
            env_file = Path(td) / '.env'
            env_file.write_text(
                'DPN_CEO_BOOT_CODE=Correct-Horse-Battery-Staple-2026!\n'
                'DPN_COO_BOOT_CODE=Another-Strong-COO-Boot-Secret-2026!\n'
                'DPN_AGENT_API_KEY=agent-key-7e2dc9c8cdd34ca891f7080da4bc7119\n',
                encoding='utf-8'
            )
            with mock.patch.object(secure_start, 'ENV_FILE', env_file), mock.patch.dict(os.environ, {}, clear=True):
                self.assertTrue(secure_start.validate_security_env())
                self.assertEqual(os.environ['DPN_CEO_BOOT_CODE'], 'Correct-Horse-Battery-Staple-2026!')
                self.assertEqual(os.environ['DPN_COO_BOOT_CODE'], 'Another-Strong-COO-Boot-Secret-2026!')
                self.assertEqual(os.environ['DPN_AGENT_API_KEY'], 'agent-key-7e2dc9c8cdd34ca891f7080da4bc7119')

    def test_rejects_conflicting_process_and_dotenv_secrets(self):
        with tempfile.TemporaryDirectory() as td:
            env_file = Path(td) / '.env'
            env_file.write_text(
                'DPN_CEO_BOOT_CODE=File-Secret-123456789\n'
                'DPN_COO_BOOT_CODE=File-COO-Secret-123456789\n'
                'DPN_AGENT_API_KEY=file-agent-key-12345678901234567890\n',
                encoding='utf-8'
            )
            process = {
                'DPN_CEO_BOOT_CODE': 'Process-Secret-123456789',
                'DPN_COO_BOOT_CODE': 'Process-COO-Secret-123456789',
                'DPN_AGENT_API_KEY': 'process-agent-key-1234567890123456'
            }
            with mock.patch.object(secure_start, 'ENV_FILE', env_file), mock.patch.dict(os.environ, process, clear=True):
                with self.assertRaises(SystemExit):
                    secure_start.validate_security_env()


if __name__ == '__main__':
    unittest.main()
