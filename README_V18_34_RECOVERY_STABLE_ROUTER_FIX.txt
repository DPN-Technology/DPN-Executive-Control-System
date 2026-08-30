DPN ECS v18.34 Recovery Stable Router Fix

Fixes included:
- Removed the broken v18.33 frontend repair script from page load.
- Restored normal routing for all non-target sections.
- Added a small recovery router that only handles Command Center, CCTV, and Alerts.
- Command Center uses the full existing v18.18 layout and no hidden repaint timer.
- CCTV and Alerts show an immediate loading shell, then render through the existing original section renderers.
- Command Center CCTV now reads the same /cctv_cameras source used by the CCTV Security section.
- CCTV command buttons refresh the current section instead of forcing unwanted jumps.
- Disabled opacity flicker classes from old patch layers.

After installing: run run.bat and press Ctrl+Shift+R once in the browser.
