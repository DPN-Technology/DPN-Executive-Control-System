import os
from urllib.parse import unquote


def email_access_allowed(user, message):
    """Allow email access only to CEO or a sender/recipient of the message."""
    if not user or not message:
        return False
    if bool(user.get('is_ceo')):
        return True
    email = str(user.get('email') or '').strip().lower()
    if not email:
        return False
    sender = str(message.get('sender') or '').strip().lower()
    recipient = str(message.get('recipient') or '').strip().lower()
    return email in {sender, recipient}


def _decode_path(value, rounds=3):
    """Decode URL-style path escaping enough to expose nested traversal attempts."""
    decoded = os.fspath(value)
    if not isinstance(decoded, str):
        return decoded
    for _ in range(rounds):
        next_value = unquote(decoded)
        if next_value == decoded:
            break
        decoded = next_value
    return decoded


def path_within_root(root, candidate):
    """Return True only when a decoded/resolved candidate is root or its descendant."""
    try:
        root_real = os.path.realpath(os.fspath(root))
        candidate_real = os.path.realpath(_decode_path(candidate))
        return os.path.commonpath([root_real, candidate_real]) == root_real
    except (TypeError, ValueError, OSError):
        return False
