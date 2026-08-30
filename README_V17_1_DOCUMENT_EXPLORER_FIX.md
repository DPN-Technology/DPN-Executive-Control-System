# DPN ECS v17.1 Company Documents File Explorer Fix

This build repairs and upgrades the Company Documents section into a file-explorer style document library.

## Added
- Left folder tree for All / Green / Yellow / Red / Purple clearance folders.
- Category folders based on uploaded document categories.
- Search box for title, filename, category, clearance, description, version, and uploaded-by fields.
- Sort by newest, name, clearance, and file size.
- File table with document icons, metadata, download, and delete buttons.
- Right-side details panel for selected files.
- Upload panel with title, folder/category, version, clearance, description, and file picker.
- Delete actions remain audit logged.
- Download actions remain audit logged.
- File storage remains encrypted using the v16 encryption layer.

## Notes
Users only see documents allowed by their clearance level. Purple/CEO can see all documents.
