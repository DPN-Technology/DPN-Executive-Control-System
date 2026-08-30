DPN Executive Control System v18.3 Stability Core Fix

Major repair included:
- Fixed command dashboard servers not showing.
  Root cause: /api/realtime/summary was selecting a servers.disk column that older v18 databases did not have, so the summary endpoint returned zero servers.
  Fix: automatic database migration now adds servers.disk during startup.
- Rebuilt dashboard fallback rendering so one broken module can no longer break the full command dashboard.
- Forced dashboard and server manager to use the fast /api/realtime/summary endpoint.
- Added no-cache control and disabled service-worker caching to prevent old broken JavaScript from staying loaded.
- Added safer UI routing for optional modules.

After installing:
1. Extract this package.
2. Run run.bat or python server.py.
3. Open http://localhost:8080
4. Press Ctrl + F5 once after opening.

Default CEO login if unchanged:
Email: ceo@dpntechnology.com
Password: admin

If you changed the CEO password, your existing password remains active because this fix does not reset users.
