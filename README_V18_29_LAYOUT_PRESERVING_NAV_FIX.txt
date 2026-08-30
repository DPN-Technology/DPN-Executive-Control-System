DPN Executive Control System v18.29 - Layout-Preserving Navigation Fix

This build corrects the v18.28 issue where the Command Center, CCTV, and Alerts layouts were replaced by simplified patch layouts.

Fixed:
- Removed the v18.27 absolute router block that had been appended to frontend/control.js.
- Removed the v18.28 simplified navigation repair script from page load.
- Added frontend/dpn_v18_29_LAYOUT_PRESERVING_NAV_FIX.js.
- Command Center keeps the advanced v18.18/v18.23 command layout.
- CCTV keeps the original CCTV Security System layout with camera cards, Add Camera form, records table, and events table.
- Alerts keeps the original alert table layout.
- All three sections switch immediately, then load records with safe timeouts.
- Kept the v18.28 server.py frontend-file serving repair intact so patch files load correctly.

Run:
1. Extract this package.
2. Run run.bat.
3. Open the browser and press Ctrl+Shift+R once.
