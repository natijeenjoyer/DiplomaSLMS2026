#!/bin/sh
set -e

# Defaults for local docker-run; Railway will inject $PORT.
: "${PORT:=8080}"
# Empty string is fine — see nginx.conf.template for behavior.
: "${API_PROXY_URL:=http://127.0.0.1:1}"

export PORT API_PROXY_URL

# Substitute only our whitelisted variables so literal Nginx variables ($uri,
# $remote_addr, $host, etc.) survive intact.
envsubst '${PORT} ${API_PROXY_URL}' \
  < /etc/nginx/templates/nginx.conf.template \
  > /etc/nginx/conf.d/default.conf

# nginx -g 'daemon off;' runs in the foreground so the container stays alive
# and signals propagate cleanly.
exec nginx -g 'daemon off;'
