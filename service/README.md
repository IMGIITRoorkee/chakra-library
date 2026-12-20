# Continuous delivery

In order to start the continuous delivery system, please follow these steps:
- Create a github webhook for the repository with a secret. The service checks the `X-Hub-Signature-256` header of every delivery and refuses deliveries when the configured secret is empty.
- Copy `config/config-stencil.yml` to `config/config.yml` and populate the values.
- Create a virtual environment and install all the dependencies from `requirements.txt`.
    ```bash
    python3 -m venv venv
    source venv/bin/activate
    pip install --upgrade pip
    pip install -r requirements.txt
    ```
- Copy the `NGINX` configuration file `nginx/nginx.conf` to `/etc/nginx/sites-available/`, make the necessary changes and activate the configuration.
    ```bash
    cp nginx/nginx.conf /etc/nginx/sites-avaliable/cms_component_library.conf
    cd ../sites-enabled/
    ln -s ../sites-available/cms_component_library.conf
    service nginx restart
    ```
- Copy `supervisord/supervisord.conf` to `/etc/supervisor/conf.d/` and populate the values. Activate this configuration by using the following commands.
    ```bash
    cp supervisord/supervisord.conf /etc/supervisor/conf.d/cms_component_library.conf
    supervisorctl reread
    supervisorctl update
    ```

## Limiting who can call the webhook

The signature check is always on. Two optional environment variables add a source address check in front of it:

| Variable | Meaning |
| --- | --- |
| `CHAKRA_WEBHOOK_ALLOWED_CIDRS` | Addresses or CIDR ranges that may call the webhook, separated by commas or spaces. Empty or unset: every address is accepted. |
| `CHAKRA_WEBHOOK_TRUSTED_PROXIES` | Addresses or CIDR ranges of the reverse proxy in front of the service. Empty or unset: the address of the connection is used. |

Other addresses get `403`. A value that is not an address or a CIDR range stops the service at start-up.

The service sees the address of whoever connects to it. Behind the NGINX configuration in this directory that is NGINX itself, so list it in `CHAKRA_WEBHOOK_TRUSTED_PROXIES` (`127.0.0.1/32` when both run on the same host). For connections from a trusted proxy the service checks the `X-Real-IP` header, which `nginx/nginx.conf` sets to the address of the caller. The header is ignored for every other connection.

GitHub publishes the ranges its webhooks are sent from under the `hooks` key of `https://api.github.com/meta`. The service does not fetch them. Print them as one line:

```bash
curl -s https://api.github.com/meta | python3 -c "import json, sys; print(','.join(json.load(sys.stdin)['hooks']))"
```

Set both variables on the `[program:cms_component_library_CD]` section of the supervisor configuration, then run `supervisorctl reread` and `supervisorctl update`:

```ini
environment = CHAKRA_WEBHOOK_ALLOWED_CIDRS="<output of the command above>",CHAKRA_WEBHOOK_TRUSTED_PROXIES="127.0.0.1/32"
```

GitHub changes these ranges from time to time. Update the list when it does, or deliveries from new ranges are refused.

Request bodies larger than 25 MB, the most GitHub sends, are refused with `413`.
