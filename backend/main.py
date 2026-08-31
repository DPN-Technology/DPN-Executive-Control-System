"""Retired DPN ECS FastAPI backend.

The canonical runtime is secure_start.py -> server_secure.py. This module is
intentionally non-runnable so obsolete authentication/CORS/bootstrap code
cannot be used as an alternate ECS deployment path.
"""

DPN_LEGACY_BACKEND_RETIRED = True

raise RuntimeError('Legacy FastAPI backend is retired for security. Use secure_start.py / server_secure.py as the canonical ECS runtime.')
