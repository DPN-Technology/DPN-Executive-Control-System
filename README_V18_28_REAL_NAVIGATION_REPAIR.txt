DPN Executive Control System v18.28 - Real Navigation Repair

Root cause fixed:
Earlier v18.24-v18.27 packages added navigation patch scripts to control.html, but server.py only served a hardcoded list of frontend files. The newer patch scripts could return 404 and never execute, so Command Center/CCTV/Alerts stayed broken or slow.

Files fixed:
- server.py
  - Now safely serves any real frontend asset from /frontend, including dpn_v18_28_REAL_NAVIGATION_REPAIR.js and future patch files.
- backend/main.py
  - Added the same direct frontend asset serving fallback if FastAPI backend is started directly.
- frontend/control.html and frontend/index.html
  - Updated to Build v18.28.
  - Removed old stacked v18.24-v18.27 router patch scripts from the page load.
  - Added v18.28 real navigation repair as the final router.
- frontend/dpn_v18_28_REAL_NAVIGATION_REPAIR.js
  - Directly handles Command Center, CCTV, and Alerts.
  - Opens the section immediately before data loads.
  - Uses timeout-safe API calls so slow endpoints cannot block navigation.
  - Captures Command Center/CCTV/Alerts buttons and generated in-page navigation buttons.

How to run:
1. Extract this folder.
2. Run run.bat.
3. Open the localhost URL shown in the console.
4. If your browser previously cached the old version, press Ctrl+Shift+R once after the page opens.

Expected result:
- Command Center opens when clicked.
- CCTV opens immediately, then loads cameras/events.
- Alerts opens immediately, then loads alert data.
