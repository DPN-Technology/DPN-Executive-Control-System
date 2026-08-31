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
        self.assertNotIn('hashlib.sha256', source)
        self.assertNotIn("allow_origins=['*']", source)
        self.assertNotIn("password:str='changeme'", source)

    def test_secure_runtime_has_email_ownership_boundary(self):
        source = (ROOT / 'server_secure.py').read_text(encoding='utf-8')
        self.assertGreaterEqual(source.count('email_access_allowed(user, row)'), 2)

    def test_secure_start_requires_explicit_boot_and_agent_secrets(self):
        source = (ROOT / 'secure_start.py').read_text(encoding='utf-8')
        self.assertIn("effective.get('DPN_CEO_BOOT_CODE', '')", source)
        self.assertIn("effective.get('DPN_COO_BOOT_CODE', '')", source)
        self.assertIn("effective.get('DPN_AGENT_API_KEY', '')", source)
        self.assertNotIn("effective.get('DPN_CEO_BOOT_CODE', 'admin')", source)
        self.assertNotIn("effective.get('DPN_AGENT_API_KEY', 'DPN-AGENT-CHANGE-ME')", source)

    def test_primary_runtime_has_no_repository_known_security_fallbacks(self):
        source = (ROOT / 'server.py').read_text(encoding='utf-8')
        self.assertIn("CEO_BOOT_CODE = os.environ['DPN_CEO_BOOT_CODE']", source)
        self.assertIn("AGENT_API_KEY=os.environ['DPN_AGENT_API_KEY']", source)
        self.assertNotIn("DPN_CEO_BOOT_CODE', 'admin", source)
        self.assertNotIn('DPN-AGENT-CHANGE-ME', source)
        self.assertNotIn("hash_pw('changeme')", source)
        self.assertNotIn("hash_pw(data.get('password','changeme'))", source)

    def test_secure_start_is_only_dotenv_security_loader(self):
        source = (ROOT / 'server.py').read_text(encoding='utf-8')
        self.assertNotIn('DPN v18.8 ENV FORCE LOADER', source)
        self.assertNotIn('def _load_local_env', source)

    def test_new_users_require_explicit_strong_password(self):
        source = (ROOT / 'server.py').read_text(encoding='utf-8')
        self.assertIn("password=str(data.get('password') or '')", source)
        self.assertIn('if len(password) < 12', source)
        self.assertIn('A strong explicit password of at least 12 characters is required', source)
        self.assertIn('hash_pw(password)', source)

    def test_primary_runtime_uses_password_kdf(self):
        source = (ROOT / 'server.py').read_text(encoding='utf-8')
        self.assertIn("hashlib.pbkdf2_hmac('sha256'", source)
        self.assertIn('pbkdf2_sha256$210000$', source)

    def test_server_secure_validates_before_importing_legacy_runtime(self):
        source = (ROOT / 'server_secure.py').read_text(encoding='utf-8')
        validate_pos = source.find('secure_start.validate_security_env()')
        legacy_import_pos = source.find('import server as legacy')
        self.assertGreaterEqual(validate_pos, 0)
        self.assertGreaterEqual(legacy_import_pos, 0)
        self.assertLess(validate_pos, legacy_import_pos)

    def test_server_secure_revalidates_in_main(self):
        source = (ROOT / 'server_secure.py').read_text(encoding='utf-8')
        main_pos = source.find('def main():')
        self.assertGreaterEqual(main_pos, 0)
        main_source = source[main_pos:]
        self.assertIn('secure_start.validate_security_env()', main_source)

    def test_secure_runtime_owns_full_health_namespace(self):
        source = (ROOT / 'server_secure.py').read_text(encoding='utf-8')
        health_pos = source.find("if path.startswith('/api/health'):")
        self.assertGreaterEqual(health_pos, 0)
        fallback_pos = source.find('return super().route_get()', health_pos)
        self.assertGreater(fallback_pos, health_pos)
        health_block = source[health_pos:fallback_pos]
        self.assertIn("if path != '/api/health':", health_block)
        self.assertNotIn('DB_PATH', health_block)
        self.assertNotIn('MASTER_KEY_FILE', health_block)


if __name__ == '__main__':
    unittest.main()
