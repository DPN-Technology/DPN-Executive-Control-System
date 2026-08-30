DPN ECS v18.33 Stable No-Flicker CCTV Match Fix

Repairs the remaining navigation/flicker issue without changing other sections.

Changes:
- Disabled the hidden v18.18 Command Center repaint timer that caused random flickering.
- Removed opacity flicker from loadingLight / fastSwitch navigation classes.
- Added a final stable router only for Command Center, CCTV Security, and Alerts.
- Other sections continue using the existing application router.
- Command Center CCTV now loads from /cctv_cameras, the same source as the CCTV Security section.
- CCTV commands refresh the current section instead of forcing unwanted section jumps.
- Preserves existing Command Center, CCTV, and Alerts layouts as closely as possible.

After installing:
1. Run run.bat.
2. In the browser press Ctrl+Shift+R once.
