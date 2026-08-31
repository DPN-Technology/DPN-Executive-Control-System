import os
import socket
from urllib.parse import urlparse

import server as legacy
from security_guards import email_access_allowed, path_within_root


class SecureHandler(legacy.Handler):
    """Security boundary layered over the current ECS handler without duplicating server.py."""

    def route_get(self):
        path = urlparse(self.path).path

        if path.startswith('/api/health'):
            return self.send_json({
                'ok': True,
                'version': '18.0',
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
        path = os.path.abspath(path)
        if not path_within_root(legacy.FRONTEND, path) or not os.path.isfile(path):
            return self.send_json({'error': 'File not found'}, 404)
        return super().serve_file(path)


def main():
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
    legacy.ThreadingHTTPServer((host, port), SecureHandler).serve_forever()


if __name__ == '__main__':
    main()
