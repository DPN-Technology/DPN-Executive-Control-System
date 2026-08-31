import os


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


def path_within_root(root, candidate):
    """Return True only when the resolved candidate is root or a descendant of root."""
    try:
        root_real = os.path.realpath(os.fspath(root))
        candidate_real = os.path.realpath(os.fspath(candidate))
        return os.path.commonpath([root_real, candidate_real]) == root_real
    except (TypeError, ValueError, OSError):
        return False
