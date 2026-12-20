#!/usr/bin/env python3
"""Checks for the webhook signature, size and source address rules. Run: python3 service/scripts/test_github.py"""

import hashlib
import hmac
import os
import sys
import tempfile
import unittest
from unittest import mock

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

    def test_refuses_empty_secret(self):
        for empty in ('', None):
            signed = sign(hashlib.sha256, 'sha256=', secret='')
            self.assertFalse(self.matches({'X-Hub-Signature-256': signed}, secret=empty))

    def test_refuses_header_without_sha256_prefix(self):
        self.assertFalse(self.matches({'X-Hub-Signature-256': SHA256[len('sha256='):]}))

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


FORM = 'application/x-www-form-urlencoded'
OTHER_BRANCH = b'payload=%7B%22ref%22%3A%22refs%2Fheads%2Fother%22%7D'
STAGING_PUSH = (
    b'payload=%7B%22ref%22%3A%22refs%2Fheads%2Fstaging%22%2C%22repository%22%3A%7B%22ssh_url%22%3A'
    b'%22git%40github.com%3AIMGIITRoorkee%2Fchakra-library.git%22%7D%7D'
)


class RouteTestCase(unittest.TestCase):
    def post(self, body=OTHER_BRANCH, headers=None, remote_addr='127.0.0.1', signed=True):
        sent = dict(headers or {})
        if signed:
            sent['X-Hub-Signature-256'] = sign(hashlib.sha256, 'sha256=', body=body)
        return github.app.test_client().post(
            '/', data=body, content_type=FORM, headers=sent, environ_base={'REMOTE_ADDR': remote_addr})

    def patched(self, name, value):
        patcher = mock.patch.object(github, name, value)
        patcher.start()
        self.addCleanup(patcher.stop)


class WebhookRouteTest(RouteTestCase):
    def setUp(self):
        self.popen = mock.MagicMock()
        self.popen.return_value.communicate.return_value = (None, None)
        self.patched('subprocess', mock.MagicMock(Popen=self.popen))

    def test_valid_sha256_delivery_starts_one_pull(self):
        response = self.post(STAGING_PUSH)
        self.assertEqual((response.status_code, response.get_data(as_text=True)), (200, 'OK'))
        self.popen.assert_called_once_with(['git', 'pull', 'origin', 'staging'], cwd='/tmp/repo')

    def test_valid_delivery_for_another_branch_keeps_its_reply(self):
        response = self.post()
        self.assertEqual((response.status_code, response.get_data(as_text=True)), (200, 'Non-staging branch'))
        self.popen.assert_not_called()

    def refused(self, response, status=400, text='Invalid Signature'):
        self.assertEqual((response.status_code, response.get_data(as_text=True)), (status, text))
        self.popen.assert_not_called()

    def test_sha1_only_delivery_is_rejected_before_any_pull(self):
        headers = {'X-Hub-Signature': sign(hashlib.sha1, 'sha1=', body=STAGING_PUSH)}
        self.refused(self.post(STAGING_PUSH, headers=headers, signed=False))

    def test_wrong_signature_is_rejected(self):
        headers = {'X-Hub-Signature-256': sign(hashlib.sha256, 'sha256=', body=STAGING_PUSH, secret='other')}
        self.refused(self.post(STAGING_PUSH, headers=headers, signed=False))

    def test_missing_signature_is_rejected(self):
        self.refused(self.post(STAGING_PUSH, signed=False))

    def test_malformed_signature_is_rejected(self):
        for value in ('sha256=', 'sha256=zz', SHA256[len('sha256='):], 'sha256=' + 'g' * 64):
            self.refused(self.post(STAGING_PUSH, headers={'X-Hub-Signature-256': value}, signed=False))

    def test_empty_secret_is_rejected(self):
        self.patched('secret', '')
        headers = {'X-Hub-Signature-256': sign(hashlib.sha256, 'sha256=', body=STAGING_PUSH, secret='')}
        self.refused(self.post(STAGING_PUSH, headers=headers, signed=False))

    def test_oversized_body_is_rejected(self):
        self.patched('MAX_BODY_BYTES', len(STAGING_PUSH) - 1)
        self.assertEqual(self.post(STAGING_PUSH).status_code, 413)
        self.popen.assert_not_called()

    def test_body_at_the_limit_is_accepted(self):
        self.patched('MAX_BODY_BYTES', len(STAGING_PUSH))
        self.assertEqual(self.post(STAGING_PUSH).status_code, 200)

    def test_default_limit_matches_the_largest_github_delivery(self):
        self.assertEqual(github.MAX_BODY_BYTES, 25 * 1024 * 1024)


class SourceAddressTest(RouteTestCase):
    def networks(self, allowed='', proxies=''):
        self.patched('allowed_networks', github.parse_networks(allowed))
        self.patched('trusted_proxies', github.parse_networks(proxies))

    def test_no_allowlist_accepts_any_address(self):
        self.networks()
        self.assertEqual(self.post(remote_addr='203.0.113.9').status_code, 200)

    def test_allowlist_accepts_listed_address(self):
        self.networks('192.0.2.0/24, 2001:db8::/32')
        self.assertEqual(self.post(remote_addr='192.0.2.7').status_code, 200)
        self.assertEqual(self.post(remote_addr='2001:db8::7').status_code, 200)

    def test_allowlist_refuses_other_address(self):
        self.networks('192.0.2.0/24')
        response = self.post(remote_addr='203.0.113.9')
        self.assertEqual((response.status_code, response.get_data(as_text=True)), (403, 'Address not allowed'))

    def test_proxy_header_is_ignored_unless_the_proxy_is_trusted(self):
        self.networks('192.0.2.0/24')
        response = self.post(remote_addr='203.0.113.9', headers={'X-Real-IP': '192.0.2.7'})
        self.assertEqual(response.status_code, 403)

    def test_trusted_proxy_header_is_checked_against_the_allowlist(self):
        self.networks('192.0.2.0/24', proxies='127.0.0.1/32')
        self.assertEqual(self.post(headers={'X-Real-IP': '192.0.2.7'}).status_code, 200)
        self.assertEqual(self.post(headers={'X-Real-IP': '203.0.113.9'}).status_code, 403)

    def test_trusted_proxy_without_a_usable_header_is_refused(self):
        self.networks('192.0.2.0/24', proxies='127.0.0.1/32')
        self.assertEqual(self.post().status_code, 403)
        self.assertEqual(self.post(headers={'X-Real-IP': 'not an address'}).status_code, 403)

    def test_allowed_address_still_needs_a_valid_signature(self):
        self.networks('192.0.2.0/24')
        self.assertEqual(self.post(remote_addr='192.0.2.7', signed=False).status_code, 400)

    def test_parse_networks_reads_commas_and_spaces(self):
        self.assertEqual(len(github.parse_networks('192.0.2.0/24,198.51.100.0/24  2001:db8::/32')), 3)
        self.assertEqual(github.parse_networks(''), [])
        self.assertEqual(github.parse_networks(None), [])

    def test_parse_networks_refuses_a_bad_entry(self):
        with self.assertRaises(ValueError):
            github.parse_networks('192.0.2.0/24, nonsense')


if __name__ == '__main__':
    unittest.main(verbosity=2)
