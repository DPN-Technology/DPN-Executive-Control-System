CREATE TABLE agent_commands(id INTEGER PRIMARY KEY, agent_id TEXT, server_id INTEGER, command TEXT, status TEXT, issued_by TEXT, result TEXT, created TEXT, completed TEXT);;
CREATE TABLE agent_hosts(id INTEGER PRIMARY KEY, agent_id TEXT UNIQUE, hostname TEXT, ip TEXT, os TEXT, version TEXT, status TEXT, cpu REAL DEFAULT 0, ram REAL DEFAULT 0, disk REAL DEFAULT 0, uptime TEXT, services TEXT, last_seen TEXT, attention_cleared INTEGER DEFAULT 0);;
CREATE TABLE alerts(id INTEGER PRIMARY KEY, source TEXT, severity TEXT, title TEXT, message TEXT, status TEXT, created TEXT, clearance_required TEXT DEFAULT 'Red', attention_cleared INTEGER DEFAULT 0);;
CREATE TABLE audit_logs(id INTEGER PRIMARY KEY, actor TEXT, action TEXT, details TEXT, created TEXT, clearance TEXT DEFAULT 'Purple', actor_user_id INTEGER DEFAULT 0, actor_name TEXT DEFAULT '', actor_email TEXT DEFAULT '', actor_role TEXT DEFAULT '', actor_clearance TEXT DEFAULT 'Purple', actor_clearance_level INTEGER DEFAULT 4, entity_type TEXT DEFAULT '', entity_id TEXT DEFAULT '', event_type TEXT DEFAULT '', audit_status TEXT DEFAULT 'OPEN', reviewed_by TEXT DEFAULT '', reviewed_at TEXT DEFAULT '', archived_by TEXT DEFAULT '', archived_at TEXT DEFAULT '', deleted_by TEXT DEFAULT '', deleted_at TEXT DEFAULT '');;
CREATE TABLE cctv_cameras(id INTEGER PRIMARY KEY, name TEXT, location TEXT, stream_url TEXT, nvr_channel TEXT, status TEXT, recording TEXT, motion_status TEXT, clearance_required TEXT DEFAULT 'Red', notes TEXT, last_event TEXT, attention_cleared INTEGER DEFAULT 0);;
CREATE TABLE cctv_events(id INTEGER PRIMARY KEY, camera_id INTEGER, event_type TEXT, severity TEXT, message TEXT, clip_url TEXT, status TEXT, created TEXT, attention_cleared INTEGER DEFAULT 0);;
CREATE TABLE db_meta(key TEXT PRIMARY KEY, value TEXT);;
CREATE TABLE door_events(id INTEGER PRIMARY KEY, door_id INTEGER, card_uid TEXT, decision TEXT, reason TEXT, created TEXT, attention_cleared INTEGER DEFAULT 0);;
CREATE TABLE doors(id INTEGER PRIMARY KEY, name TEXT, controller_url TEXT, clearance_required TEXT, state TEXT, status TEXT, last_event TEXT, attention_cleared INTEGER DEFAULT 0);;
CREATE TABLE email_attachments(id INTEGER PRIMARY KEY, email_id INTEGER, filename TEXT, mime_type TEXT, size_bytes INTEGER, data_base64 TEXT, created TEXT);;
CREATE TABLE emails(id INTEGER PRIMARY KEY, sender TEXT, recipient TEXT, subject TEXT, body TEXT, status TEXT, created TEXT, clearance_required TEXT DEFAULT 'Purple', folder TEXT DEFAULT 'Sent', is_read INTEGER DEFAULT 0, priority TEXT DEFAULT 'Normal', thread_id TEXT DEFAULT '', reply_to_id INTEGER DEFAULT 0, forwarded_from_id INTEGER DEFAULT 0);;
CREATE TABLE integrations(id INTEGER PRIMARY KEY, name TEXT, type TEXT, endpoint TEXT, api_key TEXT, status TEXT, notes TEXT, created TEXT, attention_cleared INTEGER DEFAULT 0);;
CREATE TABLE inventory(id INTEGER PRIMARY KEY, asset_tag TEXT UNIQUE, name TEXT, category TEXT, serial TEXT, assigned_to TEXT, location TEXT, status TEXT, notes TEXT, clearance_required TEXT DEFAULT 'Yellow', quantity INTEGER DEFAULT 1, purchase_date TEXT DEFAULT '', warranty_date TEXT DEFAULT '', vendor TEXT DEFAULT '', section TEXT DEFAULT 'General', asset_type TEXT DEFAULT 'Equipment', condition_state TEXT DEFAULT 'Good', criticality TEXT DEFAULT 'Standard', cost TEXT DEFAULT '', reorder_level INTEGER DEFAULT 0, last_audit TEXT DEFAULT '', attention_cleared INTEGER DEFAULT 0);;
CREATE TABLE rfid_access(id INTEGER PRIMARY KEY, card_uid TEXT, door_id INTEGER, allow INTEGER DEFAULT 1, notes TEXT, created TEXT, UNIQUE(card_uid,door_id));;
CREATE TABLE rfid_cards(id INTEGER PRIMARY KEY, card_uid TEXT UNIQUE, assigned_user_id INTEGER, clearance TEXT, status TEXT, issued TEXT, attention_cleared INTEGER DEFAULT 0);;
CREATE TABLE section_clears(id INTEGER PRIMARY KEY, user_email TEXT, section_key TEXT, cleared_at TEXT, cleared_count INTEGER DEFAULT 0);;
CREATE TABLE servers(id INTEGER PRIMARY KEY, name TEXT UNIQUE, host TEXT, port INTEGER DEFAULT 80, role TEXT, status TEXT, cpu REAL DEFAULT 0, ram REAL DEFAULT 0, latency_ms REAL DEFAULT 0, last_check TEXT, clearance_required TEXT DEFAULT 'Purple', agent_id TEXT DEFAULT '', power_state TEXT DEFAULT 'Running', notes TEXT DEFAULT '', monitor_protocol TEXT DEFAULT 'agent', monitor_endpoint TEXT DEFAULT '', api_key TEXT DEFAULT '', check_interval INTEGER DEFAULT 30, cpu_warn INTEGER DEFAULT 85, ram_warn INTEGER DEFAULT 85, disk_warn INTEGER DEFAULT 90, live_enabled INTEGER DEFAULT 1, system_type TEXT DEFAULT 'Server', hostname TEXT DEFAULT '', mac_address TEXT DEFAULT '', operating_system TEXT DEFAULT '', location TEXT DEFAULT 'Server Room', owner TEXT DEFAULT 'DPN Technology', parent_device TEXT DEFAULT '', attention_cleared INTEGER DEFAULT 0);;
CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT);;
CREATE TABLE users(id INTEGER PRIMARY KEY, name TEXT, role TEXT, clearance TEXT, email TEXT, extension TEXT, rfid TEXT, password_hash TEXT, status TEXT, is_ceo INTEGER DEFAULT 0, token TEXT, permissions_json TEXT DEFAULT '{}', attention_cleared INTEGER DEFAULT 0);;
CREATE TABLE webhook_events(id INTEGER PRIMARY KEY, source TEXT, event_type TEXT, payload TEXT, status TEXT, created TEXT, attention_cleared INTEGER DEFAULT 0);;
CREATE TABLE webhook_rules(id INTEGER PRIMARY KEY, name TEXT, source TEXT, event_type TEXT, min_severity TEXT, action TEXT, enabled INTEGER DEFAULT 1, created TEXT);;
CREATE UNIQUE INDEX idx_doors_name ON doors(name);;
CREATE UNIQUE INDEX idx_cctv_name ON cctv_cameras(name);;
CREATE UNIQUE INDEX idx_integrations_name_type ON integrations(name,type);;
CREATE INDEX idx_users_email ON users(email);;
CREATE INDEX idx_users_token ON users(token);;
CREATE INDEX idx_servers_status ON servers(status);;
CREATE INDEX idx_servers_agent ON servers(agent_id);;
CREATE INDEX idx_doors_status ON doors(status,state);;
CREATE INDEX idx_inventory_section ON inventory(section,category,status);;
CREATE INDEX idx_emails_folder_read ON emails(folder,is_read,recipient,sender);;
CREATE INDEX idx_alerts_status ON alerts(status,severity);;
CREATE INDEX idx_audit_status ON audit_logs(audit_status,created);;
CREATE INDEX idx_audit_entity ON audit_logs(entity_type,entity_id);;
CREATE INDEX idx_cctv_status ON cctv_cameras(status,recording);;
CREATE INDEX idx_webhook_status ON webhook_events(status,created);;
CREATE INDEX idx_agent_commands ON agent_commands(agent_id,status);;

-- v16 Encryption Secure additions
ALTER TABLE emails ADD COLUMN encrypted INTEGER DEFAULT 0;
ALTER TABLE email_attachments ADD COLUMN encrypted INTEGER DEFAULT 0;
CREATE TABLE IF NOT EXISTS security_events(id INTEGER PRIMARY KEY, event TEXT, details TEXT, created TEXT);
-- Email bodies and attachment data are encrypted at application layer with DPNENCv1 payloads.

-- v17.4 Company Document Folders + Encrypted File Structures
CREATE TABLE IF NOT EXISTS company_document_folders(
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    parent_id INTEGER DEFAULT 0,
    path TEXT DEFAULT '',
    clearance_required TEXT DEFAULT 'Green',
    created_by TEXT,
    created_at TEXT,
    status TEXT DEFAULT 'Active'
);
ALTER TABLE company_documents ADD COLUMN folder_id INTEGER DEFAULT 0;
ALTER TABLE company_documents ADD COLUMN path TEXT DEFAULT '';
ALTER TABLE company_documents ADD COLUMN storage_name TEXT DEFAULT '';
ALTER TABLE company_documents ADD COLUMN tags TEXT DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_doc_folders_parent ON company_document_folders(parent_id,status,clearance_required);
CREATE INDEX IF NOT EXISTS idx_company_documents_folder ON company_documents(folder_id,status,clearance_required);
