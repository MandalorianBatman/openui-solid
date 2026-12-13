#!/bin/sh
# Runs on the host in the deploy folder after `cloudflared tunnel login` was started there (container
# cf-login): waits for the owner to authorize it (cert.pem), creates the tunnel and its DNS record, puts
# the tunnel's token in tunnel.env without printing it, starts compose, then removes the account-wide
# login certificate and the tunnel's credentials file (the token is enough to run the tunnel).
set -u
NAME=openui-solid
HOSTNAME=openui-solid.blundertech.com
DIR=$(pwd)
CF="docker run --rm -v $DIR/cloudflared:/home/nonroot/.cloudflared cloudflare/cloudflared:latest"
echo "waiting for the Cloudflare authorization"
i=0
until sudo test -f cloudflared/cert.pem; do
  i=$((i + 1)); [ "$i" -gt 720 ] && { echo "FAILED: no authorization within an hour"; exit 1; }
  sleep 5
done
echo "authorized"
# The login certificate can manage every zone on the account: remove it however this script ends.
trap 'sudo find cloudflared \( -name cert.pem -o -name "*.json" \) -delete' EXIT
docker rm -f cf-login >/dev/null 2>&1
if $CF tunnel info "$NAME" >/dev/null 2>&1; then echo "tunnel $NAME exists"; else $CF tunnel create "$NAME" 2>&1 | grep -v -i "credentials\|secret" || true; fi
$CF tunnel route dns "$NAME" "$HOSTNAME" || { echo "FAILED: could not route $HOSTNAME"; exit 1; }
TOKEN=$($CF tunnel token "$NAME" 2>/dev/null)
[ -n "$TOKEN" ] || { echo "FAILED: no tunnel token"; exit 1; }
(umask 077; printf 'TUNNEL_TOKEN=%s\n' "$TOKEN" > tunnel.env)
unset TOKEN
docker compose up -d || { echo "FAILED: docker compose up"; exit 1; }
echo "DONE"
