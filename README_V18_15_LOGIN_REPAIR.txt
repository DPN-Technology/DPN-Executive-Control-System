DPN ECS v18.15 LOGIN REPAIR

Fixes:
- Repairs successful login SQL update that could block login after v18.14.
- Keeps login button as Enter DPN ECS.
- Fixes Enter-key login handler shadowing issue.
- Adds a reset script to clear failed-login lockouts if testing locked the account.

If login is still locked after extracting, run:
UNLOCK_LOGIN_WINDOWS.bat

Then run run.bat and press Ctrl+F5 once.
