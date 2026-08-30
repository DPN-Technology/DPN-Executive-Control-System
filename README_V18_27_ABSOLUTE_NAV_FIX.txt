DPN Executive Control System v18.27 Absolute Navigation Fix

This build fixes the reported issue where Command Center, CCTV Security, and Alerts did not open or were extremely slow.

What changed:
- Added an absolute final router for Command Center, CCTV, and Alerts.
- Patched control.js directly so the fix is not dependent only on an extra patch script.
- Updated control.html and index.html to load v18.27 assets.
- Command Center, CCTV, and Alerts now paint immediately before live API calls run.
- Live data calls use abort timeouts so slow endpoints cannot block navigation.
- Navigation button clicks now stop old inline handlers from re-running broken legacy routers.
- Disabled stale service worker behavior and set frontend JS/CSS/HTML to no-store.

After installing:
1. Stop the running server.
2. Replace the old folder with this package.
3. Start the server again.
4. In the browser, press Ctrl+Shift+R once or clear site data if an old service worker was cached.
