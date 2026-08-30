DPN ECS v18.31 TARGETED COMMAND / CCTV / ALERTS FIX

This build keeps the v18.30 restored section routing intact and adds one final targeted router for only these three sections:
- Command Center
- CCTV Security
- Alerts

Fixes:
- Command Center opens when clicked again.
- CCTV opens immediately, then loads cameras/events in the background.
- Alerts opens immediately, then loads alert records in the background.
- Other sections are not rebound or redirected by this fix.
- The server.py dynamic frontend asset serving repair remains intact so the v18.31 repair script actually loads.

Browser note:
After replacing the package, run run.bat and press Ctrl+Shift+R once in the browser.
