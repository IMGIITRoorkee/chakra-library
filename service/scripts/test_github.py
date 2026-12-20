#!/usr/bin/env python3
"""Checks for the webhook signature comparison. Run: python3 service/scripts/test_github.py"""

import hashlib
import hmac
import os
import sys
import tempfile
import unittest

SECRET = 'topsecret'
BODY = b'{"ref": "refs/heads/staging"}'

CONFIG = """GITHUB:
  REPOSITORY: /tmp/repo
  SECRET: topsecret
  STAGING_BRANCH: staging
  SSH_URL: git@github.com:IMGIITRoorkee/chakra-library.git
"""


def load_module():
    handle = tempfile.NamedTemporaryFile('w', suffix='.yml', delete=False)
    handle.write(CONFIG)
    handle.close()
    os.environ['CHAKRA_LIBRARY_CONFIG'] = handle.name
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import github

    return github


def sign(algorithm, prefix, body=BODY, secret=SECRET):
    return prefix + hmac.new(secret.encode(), body, algorithm).hexdigest()


github = load_module()
SHA1 = sign(hashlib.sha1, 'sha1=')
SHA256 = sign(hashlib.sha256, 'sha256=')


class SignatureMatchesTest(unittest.TestCase):
    def matches(self, headers, body=BODY, secret=SECRET):
        return github.signature_matches(secret, body, headers)

    def test_accepts_valid_sha256(self):
        self.assertTrue(self.matches({'X-Hub-Signature-256': SHA256}))

    def test_accepts_github_sending_both_headers(self):
        self.assertTrue(self.matches({'X-Hub-Signature-256': SHA256, 'X-Hub-Signature': SHA1}))

    def test_refuses_sha1_only(self):
        self.assertFalse(self.matches({'X-Hub-Signature': SHA1}))

    def test_good_sha1_does_not_rescue_bad_sha256(self):
        self.assertFalse(self.matches({'X-Hub-Signature-256': 'sha256=' + '0' * 64, 'X-Hub-Signature': SHA1}))

    def test_refuses_truncated_signature(self):
        self.assertFalse(self.matches({'X-Hub-Signature-256': SHA256[:-1]}))

    def test_refuses_tampered_body(self):
        self.assertFalse(self.matches({'X-Hub-Signature-256': SHA256}, body=b'tampered'))

    def test_refuses_wrong_secret(self):
        self.assertFalse(self.matches({'X-Hub-Signature-256': SHA256}, secret='wrongsecret'))

    def test_refuses_missing_header(self):
        self.assertFalse(self.matches({}))

    def test_refuses_non_ascii_header_without_raising(self):
        self.assertFalse(self.matches({'X-Hub-Signature-256': 'sha256=\u00e9' * 8}))

    def test_uses_constant_time_compare(self):
        calls = []
        original = github.hmac.compare_digest

        def spy(a, b):
            calls.append((a, b))
            return original(a, b)

        github.hmac.compare_digest = spy
        try:
            self.matches({'X-Hub-Signature-256': SHA256})
        finally:
            github.hmac.compare_digest = original
        self.assertEqual(len(calls), 1)


class WebhookRouteTest(unittest.TestCase):
    def test_sha1_only_delivery_is_rejected_before_any_pull(self):
        body = b'payload=%7B%22ref%22%3A%22refs%2Fheads%2Fstaging%22%7D'
        response = github.app.test_client().post(
            '/', data=body, content_type='application/x-www-form-urlencoded',
            headers={'X-Hub-Signature': sign(hashlib.sha1, 'sha1=', body=body)})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_data(as_text=True), 'Invalid Signature')


if __name__ == '__main__':
    unittest.main(verbosity=2)
