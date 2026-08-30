DPN ECS v18.14 - Direct Login Startup + Security Upgrade

Changes included:
- Application launches straight to the login screen.
- Startup splash screen is under 1 second.
- DPN logo is centered on the login card.
- Server status / system checks are delayed until after successful login.
- Remember username option added. Password is never remembered.
- Dark red / black DPN login theme added.
- Login button changed to: Enter DPN ECS.
- Build v18.14 displayed on the login screen.
- Login success/failure audit logging added.
- Failed login lockout added.

Default lockout behavior:
- 5 failed attempts locks the account.
- Lockout duration is 15 minutes.

Optional .env controls:
DPN_LOGIN_MAX_FAILURES=5
DPN_LOGIN_LOCK_MINUTES=15

Run:
1. Extract this package.
2. Start ECS with run.bat.
3. Open the app.
4. Press Ctrl + F5 once if your browser cached the older login page.
