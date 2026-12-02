#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo 'Uso: bash 02-configurar-demo.sh https://NOME.trycloudflare.com' >&2
  exit 1
fi
if [[ ! -f 'compose.yml' || ! -f 'infra/keycloak/graduate-realm.json' || ! -d 'graduate-back' ]]; then
  echo 'ERRO: execute na raiz do repositório graduate-mvp.' >&2
  exit 1
fi
PUBLIC_URL="${1%/}"
if [[ ! "$PUBLIC_URL" =~ ^https://[a-zA-Z0-9-]+\.trycloudflare\.com$ ]]; then
  echo 'ERRO: endereço deve ser uma URL https://...trycloudflare.com válida, sem caminho.' >&2
  exit 1
fi
if ! command -v docker >/dev/null 2>&1; then echo 'Instale/inicie Docker.' >&2; exit 1; fi
if ! command -v python3 >/dev/null 2>&1; then echo 'Instale Python 3.' >&2; exit 1; fi

umask 077
ROOT="$PWD"
RUNTIME="${XDG_RUNTIME_DIR:-/tmp}/graduate-cloudflare-demo-$(id -u)"
mkdir -p "$RUNTIME"
chmod 700 "$RUNTIME"
export PUBLIC_URL ROOT RUNTIME

python3 - <<'PY'
import json, os, secrets
from pathlib import Path
r = Path(os.environ['RUNTIME'])
url = os.environ['PUBLIC_URL']
original = Path(os.environ['ROOT']) / 'infra/keycloak/graduate-realm.json'
realm = json.loads(original.read_text())
for client in realm.get('clients', []):
    if client.get('clientId') == 'graduate-front':
        client['redirectUris'] = [url + '/*']
        client['webOrigins'] = [url]
        client.setdefault('attributes', {})['post.logout.redirect.uris'] = url + '/*'
password = secrets.token_urlsafe(24)
for user in realm.get('users', []):
    if user.get('username') == 'neap.demo':
        user['credentials'] = [{'type': 'password', 'value': password, 'temporary': False}]
admin = secrets.token_urlsafe(24)
(r / 'graduate-realm-tunnel.json').write_text(json.dumps(realm, ensure_ascii=False, indent=2))
(r / 'credenciais-demo.txt').write_text('Keycloak demo: neap.demo\nSenha demo: ' + password + '\nSenha admin isolado: ' + admin + '\n')
(r / 'admin-pass.txt').write_text(admin)
PY

echo 'Subindo uma instância SEPARADA de Keycloak na porta 8081; Keycloak original preservado.'
if docker container inspect graduate-demo-keycloak >/dev/null 2>&1; then
  docker rm -f graduate-demo-keycloak >/dev/null
fi
docker run -d --name graduate-demo-keycloak \
  -p 127.0.0.1:8081:8080 \
  -e KC_BOOTSTRAP_ADMIN_USERNAME=admin \
  -e KC_BOOTSTRAP_ADMIN_PASSWORD="$(cat "$RUNTIME/admin-pass.txt")" \
  -e KC_HOSTNAME="$PUBLIC_URL/auth" \
  -e KC_HTTP_RELATIVE_PATH=/auth \
  -e KC_PROXY_HEADERS=xforwarded \
  -e KC_HTTP_ENABLED=true \
  -v "$RUNTIME/graduate-realm-tunnel.json:/opt/keycloak/data/import/graduate-realm.json:ro" \
  quay.io/keycloak/keycloak:26.0 start-dev --import-realm >/dev/null

cat > "$RUNTIME/03-backend.sh" <<EOF
#!/usr/bin/env bash
set -euo pipefail
cd '$ROOT/graduate-back'
export FRONTEND_ORIGIN='$PUBLIC_URL'
export KEYCLOAK_ISSUER='$PUBLIC_URL/auth/realms/graduate'
export KEYCLOAK_JWKS_URL='http://127.0.0.1:8081/auth/realms/graduate/protocol/openid-connect/certs'
exec npm run dev
EOF

cat > "$RUNTIME/04-frontend.sh" <<EOF
#!/usr/bin/env bash
set -euo pipefail
cd '$ROOT/graduate-front'
VITE_API_URL='$PUBLIC_URL/graduate/api/v1' \\
VITE_KEYCLOAK_URL='$PUBLIC_URL/auth' \\
VITE_KEYCLOAK_REALM=graduate \\
VITE_KEYCLOAK_CLIENT_ID=graduate-front \\
npm run build
exec npm run preview -- --host 127.0.0.1 --port 5173
EOF
chmod 700 "$RUNTIME/03-backend.sh" "$RUNTIME/04-frontend.sh"

cat <<EOF

Arquivos temporários privados criados em: $RUNTIME
Credenciais novas (NÃO compartilhe): $RUNTIME/credenciais-demo.txt

Agora faça:
1. Confirme que o PostgreSQL local está ativo: docker ps
2. Finalize quaisquer servidores Nest/Vite antigos nas portas 3000 e 5173 (Ctrl+C).
3. Terminal A: bash '$RUNTIME/03-backend.sh'
4. Terminal B: bash '$RUNTIME/04-frontend.sh'
5. Mantenha o cloudflared aberto em outro terminal.
6. Confira Keycloak: curl -i 'http://127.0.0.1:8081/auth/realms/graduate/.well-known/openid-configuration'
7. Abra: $PUBLIC_URL

Não copie o arquivo credenciais-demo.txt ao chat, nem compartilhe senhas.
EOF
