#!/bin/sh
set -eu
HASH="${MOTHER_GATEWAY_BASIC_HASH:-}"
PUBLIC_HOST="${MOTHER_PUBLIC_HOST:-}"
if ! printf '%s' "$PUBLIC_HOST" | grep -Eq '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$' || [ "${#PUBLIC_HOST}" -gt 253 ]; then
  echo "Invalid public hostname" >&2
  exit 1
fi
if ! printf '%s' "$HASH" | grep -Eq '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$'; then
  echo "Missing or invalid gateway bcrypt hash" >&2
  exit 1
fi
sed -e "s|__BASIC_HASH__|${HASH}|" /etc/caddy/Caddyfile.template > /etc/caddy/Caddyfile
chmod 600 /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null
exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
