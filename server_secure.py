import json
import os
import socket
from urllib.parse import urlparse

import secure_start

# Validate the authoritative security environment before importing server.py.
# This closes the direct-start bypass where `python server_secure.py` could
# otherwise import repository-known fallback bootstrap/API-key values before
# secure_start.py had a chance to reject them.
secure_start.validate_security_env()

import server as legacy
from security_guards import email_access_allowed, path_within_root

MAX_JSON_BYTES = 2 * 1024 * 1024


class SecureHandler(legacy.Handler):
    """Security boundary layered over the current ECS handler without duplicating server.py."""

    server_version = 'DPN-ECS'
    sys_version = ''

    def end_headers(self):
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
        self.send_header('Cross-Origin-Resource-Policy', 'same-origin')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
        allowed_origin = os.environ.get('DPN_ALLOWED_ORIGIN', '').strip()
        request_origin = self.headers.get('Origin', '').strip()
        if allowed_origin and request_origin == allowed_origin:
            self.send_header('Access-Control-Allow-Origin', allowed_origin)
            self.send_header('Vary', 'Origin')
        super().end_headers()

    def send_json(self, data, code=200):
        body = json.dumps(data).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-DPN-Agent-Key')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        try:
            length = int(self.headers.get('Content-Length', '0') or 0)
        except ValueError:
            raise ValueError('Invalid Content-Length')
        if length < 0 or length > MAX_JSON_BYTES:
            raise ValueError('Request body too large')
        raw = self.rfile.read(length) if length else b'{}'
        try:
            payload = json.loads(raw.decode('utf-8') or '{}')
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise ValueError('Invalid JSON body')
        if not isinstance(payload, dict):
            raise ValueError('JSON request body must be an object')
        return payload

    def _dispatch(self, method):
        try:
            return method()
        except PermissionError as exc:
            return self.send_json({'error': str(exc)}, 403)
        except ValueError as exc:
            code = 413 if str(exc) == 'Request body too large' else 400
            return self.send_json({'error': str(exc)}, code)
        except Exception as exc:
            print('[DPN][SECURE] request failure:', type(exc).__name__)
            return self.send_json({'error': 'Internal server error'}, 500)

    def do_GET(self):
        return self._dispatch(self.route_get)

    def do_POST(self):
        return self._dispatch(self.route_post)

    def do_DELETE(self):
        return self._dispatch(self.route_delete)

    def route_get(self):
        path = urlparse(self.path).path

        # Own the entire health namespace so health-like paths cannot fall
        # through to the legacy handler that historically exposed DB_PATH.
        if path.startswith('/api/health'):
            if path != '/api/health':
                return self.send_json({'error': 'Not found'}, 404)
            return self.send_json({
                'ok': True,
                'version': '18.42',
                'time': legacy.now(),
                'encryption': 'v18 enabled',
            })

        if path.startswith('/api/emails/') and len(path.split('/')) == 4:
            user = self.user()
            try:
                email_id = int(path.split('/')[3])
            except (ValueError, IndexError):
                return self.send_json({'error': 'Invalid email id'}, 400)
            row = legacy.q('SELECT * FROM emails WHERE id=?', (email_id,), one=True)
            if not row:
                return self.send_json({'error': 'Email not found'}, 404)
            if not email_access_allowed(user, row):
                raise PermissionError('Cannot view this email')
            row = legacy.encrypt_email_row(row)
            row['attachments'] = legacy.q(
                'SELECT id,email_id,filename,mime_type,size_bytes,created,encrypted FROM email_attachments WHERE email_id=? ORDER BY id',
                (email_id,),
            )
            legacy.execq('UPDATE emails SET is_read=1 WHERE id=?', (email_id,))
            return self.send_json(row)

        return super().route_get()

    def route_post(self):
        path = urlparse(self.path).path

        if path.startswith('/api/emails/') and path.endswith('/read'):
            user = self.user()
            parts = path.split('/')
            try:
                email_id = int(parts[3])
            except (ValueError, IndexError):
                return self.send_json({'error': 'Invalid email id'}, 400)
            row = legacy.q('SELECT * FROM emails WHERE id=?', (email_id,), one=True)
            if not row:
                return self.send_json({'error': 'Email not found'}, 404)
            if not email_access_allowed(user, row):
                raise PermissionError('Cannot mark this email as read')
            legacy.execq('UPDATE emails SET is_read=1 WHERE id=?', (email_id,))
            legacy.audit(user['email'], 'EMAIL_READ', str(email_id), entity_type='EMAIL', entity_id=str(email_id))
            return self.send_json({'ok': True})

        return super().route_post()

    def serve_file(self, path):
        resolved = os.path.realpath(path)
        if not path_within_root(legacy.FRONTEND, resolved) or not os.path.isfile(resolved):
            return self.send_json({'error': 'File not found'}, 404)
        return super().serve_file(resolved)


class SecureThreadingHTTPServer(legacy.ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 64
    allow_reuse_address = True


def main():
    # Re-validate at process start so future refactors cannot bypass the gate.
    secure_start.validate_security_env()
    legacy.init_db()
    changed = legacy.encrypt_existing_sensitive_data()
    if changed:
        print(f'V18 encryption migration secured {changed} field values')
    host = os.environ.get('HOST', '0.0.0.0')
    port = int(os.environ.get('PORT', '8080'))
    print('DPN ECS Enterprise secure runtime')
    print(f'Server bind address: {host}:{port}')
    print(f'Open on this machine: http://localhost:{port}')
    try:
        lan_ip = socket.gethostbyname(socket.gethostname())
        print(f'Open from another computer on LAN: http://{lan_ip}:{port}')
    except Exception:
        pass
    server = SecureThreadingHTTPServer((host, port), SecureHandler)
    server.timeout = 30
    server.serve_forever()


if __name__ == '__main__':
    main()
