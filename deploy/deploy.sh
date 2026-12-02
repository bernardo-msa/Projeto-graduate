#!/usr/bin/env bash
# Deploy de demonstração do Graduate.
#
# Uso:
#   bash deploy/deploy.sh                      # no GitHub Codespaces (detecta a URL sozinho)
#   bash deploy/deploy.sh https://xxx.trycloudflare.com   # qualquer outra URL pública
#
# Gera senhas novas na primeira execução (guardadas em deploy/.gerado/, fora do git)
# e sobe PostgreSQL, Keycloak, NestJS e React atrás de um nginx em 127.0.0.1:${HOST_PORT}.
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GERADO="$DEPLOY_DIR/.gerado"
ENV_FILE="$GERADO/deploy.env"
HOST_PORT="${HOST_PORT:-8088}"
mkdir -p "$GERADO"
chmod 700 "$GERADO"

# 1. URL pública ---------------------------------------------------------------
if [[ $# -ge 1 && -n "$1" ]]; then
  PUBLIC_URL="$1"
elif [[ -n "${CODESPACE_NAME:-}" ]]; then
  PUBLIC_URL="https://${CODESPACE_NAME}-${HOST_PORT}.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"
else
  echo "Informe a URL pública. Ex.: bash deploy/deploy.sh https://exemplo.trycloudflare.com" >&2
  exit 1
fi
PUBLIC_URL="${PUBLIC_URL%/}"
if [[ ! "$PUBLIC_URL" =~ ^https://[A-Za-z0-9.-]+$ ]]; then
  echo "URL inválida: '$PUBLIC_URL' (use https://host, sem caminho)" >&2
  exit 1
fi
PUBLIC_HOST="${PUBLIC_URL#https://}"

# 2. Segredos (reaproveitados se já existirem: a senha do Postgres fica no volume) -
gerar() { openssl rand -hex 16 2>/dev/null || head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n'; }
ler() { [[ -f "$ENV_FILE" ]] && grep -E "^$1=" "$ENV_FILE" | head -1 | cut -d= -f2- || true; }
POSTGRES_PASSWORD="$(ler POSTGRES_PASSWORD)"
KEYCLOAK_ADMIN_PASSWORD="$(ler KEYCLOAK_ADMIN_PASSWORD)"
DEMO_PASSWORD="$(ler DEMO_PASSWORD)"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-$(gerar)}"
KEYCLOAK_ADMIN_PASSWORD="${KEYCLOAK_ADMIN_PASSWORD:-$(gerar)}"
DEMO_PASSWORD="${DEMO_PASSWORD:-Demo-$(gerar | cut -c1-10)}"

umask 077
cat > "$ENV_FILE" <<EOF
PUBLIC_URL=$PUBLIC_URL
PUBLIC_HOST=$PUBLIC_HOST
HOST_PORT=$HOST_PORT
POSTGRES_PASSWORD=$POSTGRES_PASSWORD
KEYCLOAK_ADMIN_PASSWORD=$KEYCLOAK_ADMIN_PASSWORD
DEMO_PASSWORD=$DEMO_PASSWORD
EOF

# 3. Realm do Keycloak com a URL pública e a senha nova do neap.demo -------------
sed -e "s|__PUBLIC_URL__|$PUBLIC_URL|g" -e "s|__DEMO_PASSWORD__|$DEMO_PASSWORD|g" \
  "$DEPLOY_DIR/keycloak/graduate-realm.template.json" > "$GERADO/graduate-realm.json"
chmod 644 "$GERADO/graduate-realm.json"   # o Keycloak roda com outro usuário no contêiner

# 4. Subir ------------------------------------------------------------------------
COMPOSE=(docker compose -f "$DEPLOY_DIR/compose.deploy.yml" --env-file "$ENV_FILE")
echo "==> Construindo e iniciando (a primeira vez leva alguns minutos)..."
"${COMPOSE[@]}" up -d --build --force-recreate

# 5. Esperar ficar pronto ---------------------------------------------------------
LOCAL="http://127.0.0.1:$HOST_PORT"
esperar() {
  local nome="$1" url="$2"
  printf '==> Aguardando %s ' "$nome"
  for _ in $(seq 1 90); do
    if curl -fsS -o /dev/null "$url"; then echo "ok"; return 0; fi
    printf '.'; sleep 5
  done
  echo " FALHOU"
  echo "    Veja os logs: docker compose -f deploy/compose.deploy.yml --env-file deploy/.gerado/deploy.env logs --tail=80" >&2
  return 1
}
esperar "Keycloak" "$LOCAL/auth/realms/graduate/.well-known/openid-configuration"
esperar "API" "$LOCAL/graduate/api/v1/health"
esperar "Frontend" "$LOCAL/"

# 6. No Codespaces, tentar deixar a porta pública (se falhar, faça pela aba PORTS) -
if [[ -n "${CODESPACE_NAME:-}" ]] && command -v gh >/dev/null; then
  gh codespace ports visibility "$HOST_PORT:public" -c "$CODESPACE_NAME" >/dev/null 2>&1 \
    && echo "==> Porta $HOST_PORT marcada como pública." \
    || echo "==> ATENÇÃO: marque a porta $HOST_PORT como Public na aba PORTS (botão direito > Port Visibility > Public)."
fi

cat <<EOF

============================================================
  Graduate publicado em:  $PUBLIC_URL
  Usuário de demonstração: neap.demo
  Senha:                   $DEMO_PASSWORD
  (as senhas ficam em deploy/.gerado/deploy.env — não faça commit)
============================================================
EOF
