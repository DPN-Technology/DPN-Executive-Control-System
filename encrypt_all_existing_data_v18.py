import server

if __name__ == '__main__':
    server.init_db()
    changed = server.encrypt_existing_sensitive_data()
    print(f'V18 encryption migration complete. Secured field values: {changed}')
    print(f'Master key file: {server.MASTER_KEY_FILE}')
