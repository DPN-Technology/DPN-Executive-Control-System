# DPN ECS v17.5 — Windows-Style Company Documents Explorer

This build upgrades the Company Documents section into a Windows File Explorer style interface.

## Added
- Left navigation folder tree.
- Root and All Documents views.
- Breadcrumb address bar.
- Back, Forward, Up, Refresh controls.
- New Folder control.
- Upload Files control.
- Upload Folder Structure control.
- Details view and Large Icons view.
- Sort by name, newest, size, or clearance.
- Search across filenames, paths, categories, tags, descriptions, and clearance levels.
- Right-side details/properties pane.
- Double-click folder/file behavior.
- Download/delete actions from the file list and details pane.
- SQL-backed folder/file records remain enabled.
- Encrypted file content storage remains enabled.

## Notes
Folder metadata is stored in `company_document_folders`.
File metadata and encrypted file content are stored in `company_documents`.
