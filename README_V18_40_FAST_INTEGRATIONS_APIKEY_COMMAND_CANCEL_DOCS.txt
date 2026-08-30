DPN Executive Control System v18.40
Fast Integrations + API Key Editing + Queued Command Cancel + PDF Documentation

Built on top of v18.39.

Changes:
- Integrations / Hooks now opens immediately with a lightweight shell.
- Integration data loads asynchronously so the page does not wait on every backend table before showing.
- Added editable Integration API Key fields.
- Added editable Integration name, type, endpoint, status, and notes fields.
- Added Add Integration form.
- Added per-command Cancel button for queued agent commands.
- Added Cancel All Pending queued agent commands button.
- Added /api/agent_commands/cancel_all backend endpoint.
- Added /api/integrations POST backend endpoint for adding integrations.
- Added /api/integrations/{id}/config backend endpoint for saving integration/API key changes.
- Added Download Setup PDF button to Integrations / Hooks.
- Included frontend/docs/DPN_ECS_Integrations_Setup_Guide_v18_40.pdf.
- Kept existing Command Center, CCTV, Alerts, RFID, WatchTower, and server control behavior intact.

Run:
1. Extract this folder.
2. Run run.bat.
3. Open the app.
4. Press Ctrl+Shift+R once in the browser.
5. Open Integrations / Hooks.

Notes:
- API keys and integration notes are encrypted when saved through the new v18.40 integration editor.
- Cancelling queued commands only works while the command status is Pending.
- Completed commands remain in command history and cannot be cancelled after completion.
