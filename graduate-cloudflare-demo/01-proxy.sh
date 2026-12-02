#!/usr/bin/env bash
set -euo pipefail

# Execute na raiz graduate-mvp.
if [[ ! -f 'compose.yml' || ! -f 'infra/keycloak/graduate-realm.json' || ! -d 'graduate-front' ]]; then
  echo 'ERRO: abra o terminal na raiz de graduate-mvp antes de executar este script.' >&2
  exit 1
fi
if ! command -v nginx >/dev/null 2>&1; then
  echo 'ERRO: Nginx ausente. Instale com: sudo apt install -y nginx' >&2
  exit 1
fi

RUNTIME="${XDG_RUNTIME_DIR:-/tmp}/graduate-cloudflare-demo-$(id -u)"
mkdir -p "$RUNTIME"
chmod 700 "$RUNTIME"

cat > "$RUNTIME/nginx.conf" <<EOF
worker_processes 1;
pid $RUNTIME/nginx.pid;
error_log $RUNTIME/nginx-error.log;
events { worker_connections 256; }
http {
  access_log $RUNTIME/nginx-access.log;
  client_max_body_size 15m;
  server {
    listen 127.0.0.1:8090;
    server_name _;

    # Não exponha a área administrativa do Keycloak no túnel público.
    location = /auth/admin { return 403; }
    location ^~ /auth/admin/ { return 403; }
    location = /auth/realms/master { return 403; }
    location ^~ /auth/realms/master/ { return 403; }

    location /auth/ {
      proxy_pass http://127.0.0.1:8081;
      proxy_set_header Host \$http_host;
      proxy_set_header X-Forwarded-Host \$http_host;
      proxy_set_header X-Forwarded-Proto https;
      proxy_set_header X-Forwarded-Port 443;
      proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
      proxy_read_timeout 90s;
    }
    location ^~ /graduate/api/v1/ {
      proxy_pass http://127.0.0.1:3000;
      proxy_set_header Host \$http_host;
      proxy_set_header X-Forwarded-Proto https;
      proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
      proxy_read_timeout 90s;
    }
    location / {
      proxy_pass http://127.0.0.1:5173;
      proxy_set_header Host 127.0.0.1:5173;
      proxy_set_header X-Forwarded-Proto https;
      proxy_read_timeout 60s;
    }
  }
}
EOF

nginx -t -c "$RUNTIME/nginx.conf"
if [[ -f "$RUNTIME/nginx.pid" ]] && kill -0 "$(cat "$RUNTIME/nginx.pid")" 2>/dev/null; then
  nginx -s reload -c "$RUNTIME/nginx.conf"
  echo 'Proxy local recarregado.'
else
  nginx -c "$RUNTIME/nginx.conf"
  echo 'Proxy local iniciado.'
fi
printf '\nPonto de entrada local: http://127.0.0.1:8090\n'
printf 'Em outro terminal, execute:\n  cloudflared tunnel --url http://127.0.0.1:8090\n'
printf 'Copie a URL https://...trycloudflare.com gerada e use com 02-configurar-demo.sh.\n'
