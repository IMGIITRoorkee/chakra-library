from flask import Flask, request
import io
import ipaddress
import os
import yaml
import hmac
import hashlib
import json
import subprocess

CONFIG_PATH = os.environ.get('CHAKRA_LIBRARY_CONFIG', '../config/config.yml')

with io.open(CONFIG_PATH, 'r') as stream:
    try:
        CONFIG = yaml.safe_load(stream)
    except yaml.YAMLError as exc:
        print(exc)
        raise

repository = CONFIG['GITHUB']['REPOSITORY']
secret = CONFIG['GITHUB']['SECRET']
staging = CONFIG['GITHUB']['STAGING_BRANCH']
ssh_url = CONFIG['GITHUB']['SSH_URL']

# GitHub does not deliver payloads larger than 25 MB.
MAX_BODY_BYTES = 25 * 1024 * 1024


def parse_networks(value):
    """Read a comma or space separated list of addresses or CIDR ranges."""
    return [ipaddress.ip_network(item, strict=False) for item in (value or '').replace(',', ' ').split()]


allowed_networks = parse_networks(os.environ.get('CHAKRA_WEBHOOK_ALLOWED_CIDRS'))
trusted_proxies = parse_networks(os.environ.get('CHAKRA_WEBHOOK_TRUSTED_PROXIES'))

app = Flask(__name__)


def in_networks(address, networks):
    try:
        parsed = ipaddress.ip_address((address or '').strip())
    except ValueError:
        return False
    return any(parsed in network for network in networks)


def address_allowed(remote_addr, headers):
    """Without an allowlist every address passes; X-Real-IP counts only when the peer is a trusted proxy."""
    if not allowed_networks:
        return True
    if in_networks(remote_addr, trusted_proxies):
        return in_networks(headers.get('X-Real-IP'), allowed_networks)
    return in_networks(remote_addr, allowed_networks)


def signature_matches(shared_secret, body, headers):
    """Check X-Hub-Signature-256 in constant time; GitHub sends it on every signed delivery, so SHA-1 is refused."""
    if not shared_secret:
        return False
    sent = headers.get('X-Hub-Signature-256') or ''
    expected = 'sha256=' + hmac.new(shared_secret.encode(), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected.encode(), sent.encode())


@app.route('/', methods=['POST'])
def server():
    if not address_allowed(request.remote_addr, request.headers):
        return "Address not allowed", 403
    request.max_content_length = MAX_BODY_BYTES
    if (request.content_length or 0) > MAX_BODY_BYTES:
        return "Payload too large", 413
    body = request.get_data()
    if signature_matches(secret, body, request.headers):
        payload = request.form.get("payload")
        payload = json.loads(payload)
        
        if payload["ref"] == f"refs/heads/{staging}":
            if payload["repository"]["ssh_url"] == ssh_url:
                pull = subprocess.Popen(["git", "pull", "origin", staging], cwd=repository)
                output, error = pull.communicate()
                print(output, error)
                return "OK", 200
            else:
                return "Request from non-root repository", 400
        else:
            return "Non-staging branch", 200
    else:
        return "Invalid Signature", 400
