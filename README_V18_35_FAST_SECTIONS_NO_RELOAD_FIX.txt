DPN ECS v18.35 - Fast Sections / No Reload Fix

This build keeps the v18.34 recovery base but replaces the heavy Command Center/CCTV/Alerts routing layer.

Fixes:
- Command Center opens without waiting for every live data call.
- CCTV Security opens without full page repaint/reload behavior.
- Alerts opens without full page repaint/reload behavior.
- CCTV buttons update in place instead of forcing show('cctv') or repainting the whole page.
- Command Center CCTV uses the same /cctv_cameras data used by the CCTV Security section.
- Command Center server/CCTV/door/queued-command buttons no longer force full section reloads after every click.
- Other sections are left on the existing app router.

Install:
1. Replace your old folder with this build.
2. Run run.bat.
3. In the browser press Ctrl+Shift+R one time.
