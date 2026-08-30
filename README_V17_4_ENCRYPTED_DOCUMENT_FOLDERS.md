# DPN ECS v17.4 — Encrypted Company Document Folders

This build upgrades Company Documents into a database-backed encrypted file explorer.

## Added
- Create folders from the Company Documents section.
- Create nested folder structures.
- Upload one or more files into the selected folder.
- Upload a full folder structure using the browser folder picker.
- Store folder records in SQL using `company_document_folders`.
- Store file records in SQL using `company_documents`.
- Store file bytes encrypted using the existing DPN master key encryption system.
- Preserve file path metadata for folder-structure uploads.
- Download/delete files from the explorer.
- Delete folders and their contained files.
- Audit log folder creation, folder deletion, uploads, downloads, and deletes.

## Important Security Note
Back up this file:

`data/security/master.key`

If the master key is lost, encrypted documents cannot be recovered.

## Usage
1. Open Company Documents.
2. Click **New Folder** to create folders.
3. Click **Upload Files** to upload selected files into the current folder.
4. Click **Upload Folder Structure** to preserve nested folder paths.
5. Use the left folder tree to browse.
