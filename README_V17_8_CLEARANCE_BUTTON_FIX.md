# DPN ECS v17.8 Document Clearance Button Fix

This build fixes the missing document/folder clearance controls in Company Documents.

Added visible controls:
- Change Clearance button on each folder row
- Change Clearance button on each file row
- Change Selected Clearance button in the top file-explorer toolbar
- Change Clearance panel in the right-side Details pane after selecting an item
- Folder recursive checkbox to apply clearance to subfolders/files

Backend endpoints retained:
- POST /api/company_documents/{id}/clearance
- POST /api/company_document_folders/{id}/clearance

All changes are stored in SQL and audit logged.
