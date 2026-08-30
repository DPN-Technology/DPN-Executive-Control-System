# DPN ECS v17.3 Company Documents Route Repair

This build fixes the Company Documents navigation issue that caused the button to fall back to Command Center.

## What was fixed

- Added a final route override at the end of `frontend/control.js`.
- Company Documents now renders after all older `show()` wrappers are loaded.
- `frontend/index.html` now matches `frontend/control.html` so old direct index loads cannot show the old v14/v15 interface.
- The Company Documents section remains a file-explorer style module with clearance folders, categories, upload, download, delete, details, and audit logging.

## Run

Run `run.bat`, then open `http://localhost:8080`.

If an old server is still running on port 8080, close it or run the new `run.bat` from this package.
