#!/usr/bin/env bash
set -euo pipefail
RUNTIME="${XDG_RUNTIME_DIR:-/tmp}/graduate-cloudflare-demo-$(id -u)"
echo 'Pare com Ctrl+C os terminais do backend, frontend e cloudflared.'
if docker container inspect graduate-demo-keycloak >/dev/null 2>&1; then docker rm -f graduate-demo-keycloak; fi
if [[ -f "$RUNTIME/nginx.pid" ]] && kill -0 "$(cat "$RUNTIME/nginx.pid")" 2>/dev/null; then
  nginx -s stop -c "$RUNTIME/nginx.conf"
fi
echo 'Proxy e Keycloak de demonstração encerrados.'
echo 'Dados PostgreSQL originais não foram removidos.'
