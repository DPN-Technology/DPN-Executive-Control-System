DPN Executive Control System v18.25 - CCTV + Alerts Navigation Speed Fix

Fixed:
- CCTV Security section now opens immediately instead of waiting on camera/event API calls.
- Alerts section now opens immediately instead of waiting on the alerts API call.
- Added timeout-protected loading for /cctv_cameras, /cctv_events, and /alerts.
- Added a final loaded router override so older stacked navigation scripts cannot hijack CCTV or Alerts navigation.
- Rebound sidebar/header CCTV and Alerts buttons to the new fast router.
- Kept Command Center v18.24 navigation speed fix intact.

Files changed:
- frontend/dpn_v18_25_cctv_alerts_nav_speed_fix.js
- frontend/control.html
- frontend/index.html

How to use:
1. Extract this package.
2. Run the app normally with run.bat or run_production.bat.
3. Hard refresh the browser with Ctrl + F5 if an older cached script appears.
