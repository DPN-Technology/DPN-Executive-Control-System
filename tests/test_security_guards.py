import os
import tempfile
import unittest

from security_guards import email_access_allowed, path_within_root


class EmailAuthorizationTests(unittest.TestCase):
    def setUp(self):
        self.message = {
            'sender': 'sender@dpntechnology.com',
            'recipient': 'recipient@dpntechnology.com',
            'folder': 'Inbox',
        }

    def test_sender_can_access(self):
        self.assertTrue(email_access_allowed({'email': 'sender@dpntechnology.com', 'is_ceo': 0}, self.message))

    def test_recipient_can_access(self):
        self.assertTrue(email_access_allowed({'email': 'recipient@dpntechnology.com', 'is_ceo': 0}, self.message))

    def test_ceo_can_access(self):
        self.assertTrue(email_access_allowed({'email': 'ceo@dpntechnology.com', 'is_ceo': 1}, self.message))

    def test_unrelated_user_cannot_access_inbox_message(self):
        self.assertFalse(email_access_allowed({'email': 'other@dpntechnology.com', 'is_ceo': 0}, self.message))

    def test_unrelated_user_cannot_access_sent_message(self):
        sent = dict(self.message, folder='Sent')
        self.assertFalse(email_access_allowed({'email': 'other@dpntechnology.com', 'is_ceo': 0}, sent))


class StaticPathContainmentTests(unittest.TestCase):
    def test_child_is_allowed(self):
        with tempfile.TemporaryDirectory() as root:
            self.assertTrue(path_within_root(root, os.path.join(root, 'app.js')))

    def test_parent_traversal_is_rejected(self):
        with tempfile.TemporaryDirectory() as root:
            self.assertFalse(path_within_root(root, os.path.join(root, '..', 'secret.txt')))

    def test_sibling_prefix_is_rejected(self):
        with tempfile.TemporaryDirectory() as parent:
            root = os.path.join(parent, 'frontend')
            sibling = os.path.join(parent, 'frontend-private', 'secret.txt')
            os.mkdir(root)
            os.mkdir(os.path.dirname(sibling))
            self.assertFalse(path_within_root(root, sibling))

    def test_absolute_path_is_rejected(self):
        with tempfile.TemporaryDirectory() as root:
            with tempfile.TemporaryDirectory() as outside:
                self.assertFalse(path_within_root(root, os.path.join(outside, 'secret.txt')))

    def test_percent_encoded_parent_traversal_is_rejected(self):
        with tempfile.TemporaryDirectory() as root:
            encoded = os.path.join(root, '%2e%2e', 'secret.txt')
            self.assertFalse(path_within_root(root, encoded))

    def test_double_encoded_parent_traversal_is_rejected(self):
        with tempfile.TemporaryDirectory() as root:
            encoded = os.path.join(root, '%252e%252e', 'secret.txt')
            self.assertFalse(path_within_root(root, encoded))


if __name__ == '__main__':
    unittest.main()
