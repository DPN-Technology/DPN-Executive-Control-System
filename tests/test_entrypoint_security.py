import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]


class EntrypointSecurityTests(unittest.TestCase):
    def test_legacy_primary_entrypoint_cannot_start_directly(self):
        source = (ROOT / 'server.py').read_text(encoding='utf-8')
        self.assertIn('Direct server.py startup is disabled', source)
        self.assertIn('secure_start.py', source)

    def test_parallel_fastapi_backend_is_retired(self):
        source = (ROOT / 'backend' / 'main.py').read_text(encoding='utf-8')
        marker = 'DPN_LEGACY_BACKEND_RETIRED = True'
        self.assertIn(marker, source)
        self.assertIn('Legacy FastAPI backend is retired', source)

    def test_secure_runtime_has_email_ownership_boundary(self):
        source = (ROOT / 'server_secure.py').read_text(encoding='utf-8')
        self.assertGreaterEqual(source.count('email_access_allowed(user, row)'), 2)

    def test_secure_start_requires_explicit_boot_and_agent_secrets(self):
        source = (ROOT / 'secure_start.py').read_text(encoding='utf-8')
        self.assertIn("effective.get('DPN_CEO_BOOT_CODE', '')", source)
        self.assertIn("effective.get('DPN_AGENT_API_KEY', '')", source)
        self.assertNotIn("effective.get('DPN_CEO_BOOT_CODE', 'admin')", source)
        self.assertNotIn("effective.get('DPN_AGENT_API_KEY', 'DPN-AGENT-CHANGE-ME')", source)


if __name__ == '__main__':
    unittest.main()
