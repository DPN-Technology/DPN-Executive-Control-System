DPN Executive Control System v18.4 - No-Flicker Command Center Stability Fix

What was fixed:
- Removed the full-page 5-second auto refresh that caused Command Center and other pages to flicker.
- Stopped older realtime timers from rebuilding the dashboard at the same time.
- Delayed boot until the final router is loaded so old routers do not draw first.
- Command Center and Servers now use the fast /api/realtime/summary endpoint without forced DOM rebuild loops.
- Header counts still update quietly in the background every 15 seconds.
- Manual Refresh Now still reloads the current page when needed.

Install:
1. Extract this zip.
2. Run run.bat or run_production.bat.
3. Open the system in the browser.
4. Press Ctrl + F5 one time to clear the old cached frontend.

Notes:
- This fix does not delete your database.
- Existing data/dpn_control.db is preserved in the package.
- If a browser has an older cached service worker, Ctrl + F5 once after launch is required.
