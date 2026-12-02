#!/usr/bin/env bash
# Graduate — demonstração HTTPS temporária, sem VPS.
# Executar: bash graduate-cloudflare-demo/iniciar-demo.sh [--status|--parar|--url https://...trycloudflare.com]
set -Eeuo pipefail
umask 077

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd -- "$SCRIPT_DIR/.." && pwd)"
RUNTIME="${XDG_RUNTIME_DIR:-/tmp}/graduate-cloudflare-demo-$(id -u)"
mkdir -p "$RUNTIME"
chmod 700 "$RUNTIME"
cd "$ROOT"

SESSION_SETUP_STARTED=false
cleanup_failed_setup() {
  if [[ "$SESSION_SETUP_STARTED" == true ]]; then
    printf '\nEncerrando serviços temporários após a falha, para não deixar uma URL exposta.\n' >&2
    stop_owned_group "$RUNTIME/frontend.pid"
    stop_owned_group "$RUNTIME/backend.pid"
    stop_owned_group "$RUNTIME/cloudflared.pid"
    if [[ -f "$SCRIPT_DIR/03-encerrar-demo.sh" ]]; then
      bash "$SCRIPT_DIR/03-encerrar-demo.sh" >/dev/null 2>&1 || true
    fi
    rm -f "$RUNTIME/url-publica.txt"
  fi
}
fail() {
  printf '\nERRO: %s\n' "$*" >&2
  cleanup_failed_setup
  exit 1
}
trap 'code=$?; trap - ERR; printf "\nUma etapa falhou (código %s). Consulte os logs do Graduate.\n" "$code" >&2; cleanup_failed_setup; exit "$code"' ERR
info() { printf '\n==> %s\n' "$*"; }
need() { command -v "$1" >/dev/null 2>&1 || fail "Programa '$1' ausente. Instale-o antes de iniciar."; }

# O processo deve ser uma sessão criada pelo `setsid` deste script. Isso evita
# enviar sinais a grupos de processos desconhecidos por causa de PIDs reciclados.
owned_group_alive() {
  local pidfile="$1" pid sid
  [[ -s "$pidfile" ]] || return 1
  pid="$(cat "$pidfile")"
  [[ "$pid" =~ ^[0-9]+$ ]] || return 1
  kill -0 "$pid" 2>/dev/null || return 1
  sid="$(ps -o sid= -p "$pid" 2>/dev/null | tr -d ' ')"
  [[ "$sid" == "$pid" ]]
}

stop_owned_group() {
  local pidfile="$1" pid
  if owned_group_alive "$pidfile"; then
    pid="$(cat "$pidfile")"
    kill -TERM -- "-$pid" 2>/dev/null || true
  fi
  rm -f "$pidfile"
}

show_credentials() {
  local url=""
  if [[ -s "$RUNTIME/url-publica.txt" ]]; then url="$(cat "$RUNTIME/url-publica.txt")"; fi
  printf '\n============================================================\n'
  printf ' GRADUATE — DEMONSTRAÇÃO EXTERNA TEMPORÁRIA\n'
  printf '============================================================\n'
  printf ' URL pública: %s\n' "${url:-[não gerada]}"
  if [[ -s "$RUNTIME/credenciais-demo.txt" ]]; then
    # Exibir apenas a conta de demonstração, nunca a senha do admin por padrão.
    grep -E '^(Keycloak demo|Senha demo):' "$RUNTIME/credenciais-demo.txt" || true
    printf ' Credenciais administrativas: arquivo privado em %s\n' "$RUNTIME/credenciais-demo.txt"
  else
    printf ' Credenciais: ainda não configuradas.\n'
  fi
  printf '============================================================\n'
  printf ' ATENÇÃO: a senha ficará visível no histórico de rolagem do terminal.\n'
  printf ' Não publique capturas contendo a senha. Use apenas dados fictícios.\n'
  printf ' Este é um túnel para seu NOTEBOOK, não um servidor externo.\n'
  printf '============================================================\n'
  printf '\n Status: bash "%s/iniciar-demo.sh" --status\n' "$SCRIPT_DIR"
  printf ' Encerrar: bash "%s/iniciar-demo.sh" --parar\n' "$SCRIPT_DIR"
  printf ' Logs em: %s\n' "$RUNTIME"
}

is_listening() {
  local port="$1"
  ss -H -ltn 2>/dev/null | awk '{print $4}' | grep -Eq "(:|\\])${port}$"
}

is_running_container() {
  [[ "$(docker inspect -f '{{.State.Running}}' "$1" 2>/dev/null || true)" == "true" ]]
}

stop_demo() {
  info 'Encerrando apenas os processos controlados pelo script...'
  stop_owned_group "$RUNTIME/frontend.pid"
  stop_owned_group "$RUNTIME/backend.pid"
  stop_owned_group "$RUNTIME/cloudflared.pid"
  if [[ -f "$SCRIPT_DIR/03-encerrar-demo.sh" ]]; then
    bash "$SCRIPT_DIR/03-encerrar-demo.sh" || true
  fi
  rm -f "$RUNTIME/url-publica.txt" "$RUNTIME/tunel-externo.txt"
  printf '\nO PostgreSQL e seus dados NÃO foram apagados.\n'
  printf 'Se você iniciou um cloudflared manualmente em outro terminal, encerre-o com Ctrl+C.\n'
}

status_demo() {
  printf '\nESTADO DA DEMONSTRAÇÃO\n'
  for service in cloudflared backend frontend; do
    if owned_group_alive "$RUNTIME/$service.pid"; then
      printf ' %-12s funcionando (PID %s)\n' "$service" "$(cat "$RUNTIME/$service.pid")"
    else
      printf ' %-12s não gerenciado por este script\n' "$service"
    fi
  done
  if command -v docker >/dev/null 2>&1; then
    for c in graduate-mvp-postgres-1 graduate-demo-keycloak; do
      if is_running_container "$c"; then printf ' %-24s ativo\n' "$c"; else printf ' %-24s parado/ausente\n' "$c"; fi
    done
  fi
  show_credentials
}

URL_FORNECIDA=""
case "${1:-}" in
  --parar|stop) stop_demo; exit 0 ;;
  --status|status) status_demo; exit 0 ;;
  --ajuda|-h|--help)
    cat <<'HELP'
Uso:
  bash graduate-cloudflare-demo/iniciar-demo.sh
  bash graduate-cloudflare-demo/iniciar-demo.sh --url https://seu-endereco.trycloudflare.com
  bash graduate-cloudflare-demo/iniciar-demo.sh --status
  bash graduate-cloudflare-demo/iniciar-demo.sh --parar

Sem --url, cria e gerencia automaticamente um Quick Tunnel novo.
Use --url apenas para REAPROVEITAR um túnel que você já deixou aberto
manualmente em outro terminal.
HELP
    exit 0 ;;
  --url) [[ $# -eq 2 ]] || fail 'Use --url seguido da URL completa.'; URL_FORNECIDA="$2" ;;
  "") ;;
  *) fail "Opção não reconhecida: $1. Use --help." ;;
esac

[[ -f compose.yml && -f infra/keycloak/graduate-realm.json && -d graduate-back && -d graduate-front ]] || fail 'Não encontrei a estrutura do Graduate. Coloque os scripts dentro de graduate-mvp/graduate-cloudflare-demo.'
[[ -f graduate-back/.env ]] || fail 'Falta graduate-back/.env. Não alterei a configuração do banco.'
for cmd in bash docker nginx cloudflared npm python3 curl ss setsid ps; do need "$cmd"; done

if [[ -n "$URL_FORNECIDA" && ! "$URL_FORNECIDA" =~ ^https://[a-zA-Z0-9-]+\.trycloudflare\.com/?$ ]]; then
  fail 'A URL fornecida precisa ser https://NOME.trycloudflare.com'
fi
URL_FORNECIDA="${URL_FORNECIDA%/}"

# Se a sessão já estiver operando e seu URL não mudou, não recriar o Keycloak:
# isso preserva o login e a senha de demonstração.
if [[ -z "$URL_FORNECIDA" ]] && owned_group_alive "$RUNTIME/cloudflared.pid" \
   && owned_group_alive "$RUNTIME/backend.pid" \
   && owned_group_alive "$RUNTIME/frontend.pid" \
   && is_running_container graduate-demo-keycloak \
   && [[ -s "$RUNTIME/url-publica.txt" ]]; then
  info 'A demonstração já está funcionando. Não recriei os serviços.'
  show_credentials
  exit 0
fi

printf '\nEste comando PUBLICARÁ temporariamente o Graduate na internet.\n'
printf 'O PostgreSQL local será usado: confira se contém SOMENTE DADOS FICTÍCIOS.\n'
if [[ -t 0 ]]; then
  read -r -p 'Confirma dados exclusivamente fictícios? Digite SIM: ' confirmacao
  [[ "$confirmacao" == 'SIM' ]] || fail 'Operação cancelada. Nenhum serviço foi publicado.'
else
  fail 'Execute o script em um terminal interativo para confirmar o uso de dados fictícios.'
fi

# Não matar serviços iniciados manualmente, nem ligar uma aplicação com configuração
# antiga que pode continuar apontando para localhost ou para outro túnel.
if is_listening 3000 && ! owned_group_alive "$RUNTIME/backend.pid"; then
  fail 'Porta 3000 em uso por backend manual. Encerre-o com Ctrl+C e execute o script novamente.'
fi
if is_listening 5173 && ! owned_group_alive "$RUNTIME/frontend.pid"; then
  fail 'Porta 5173 em uso por frontend manual. Encerre-o com Ctrl+C e execute o script novamente.'
fi

# O script também gerencia execuções anteriores; não abre duas cópias do Nest ou Vite.
stop_owned_group "$RUNTIME/backend.pid"
stop_owned_group "$RUNTIME/frontend.pid"

info 'Iniciando PostgreSQL original, sem criar outro banco...' 
if ! docker container inspect graduate-mvp-postgres-1 >/dev/null 2>&1; then
  fail 'Contêiner graduate-mvp-postgres-1 ausente. Inicialize seu PostgreSQL existente antes de continuar.'
fi
if ! is_running_container graduate-mvp-postgres-1; then
  docker start graduate-mvp-postgres-1 >/dev/null
fi

info 'Conferindo que o banco já está pronto...'
pg_ready=false
for _ in $(seq 1 50); do
  health="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' graduate-mvp-postgres-1 2>/dev/null || true)"
  if [[ "$health" == healthy || "$health" == running ]]; then pg_ready=true; break; fi
  sleep 1
done
[[ "$pg_ready" == true ]] || fail 'PostgreSQL não ficou saudável. Verifique: docker logs graduate-mvp-postgres-1'

info 'Verificando/iniciando proxy Nginx local...'
bash "$SCRIPT_DIR/01-proxy.sh"
SESSION_SETUP_STARTED=true

if [[ -n "$URL_FORNECIDA" ]]; then
  PUBLIC_URL="$URL_FORNECIDA"
  printf '%s\n' "1" > "$RUNTIME/tunel-externo.txt"
  info "Reutilizando URL de túnel externo: $PUBLIC_URL"
  if owned_group_alive "$RUNTIME/cloudflared.pid"; then
    info 'Havia um túnel gerenciado antigo; vou encerrá-lo para evitar duas URLs públicas.'
    stop_owned_group "$RUNTIME/cloudflared.pid"
  fi
else
  # Se há um túnel gerenciado anterior que caiu parcialmente, reiniciá-lo,
  # pois o Quick Tunnel não garante reaproveitamento da URL.
  stop_owned_group "$RUNTIME/cloudflared.pid"
  info 'Solicitando novo endereço HTTPS gratuito à Cloudflare...'
  : > "$RUNTIME/cloudflared.log"
  setsid cloudflared tunnel --url http://127.0.0.1:8090 \
    > "$RUNTIME/cloudflared.log" 2>&1 < /dev/null &
  echo "$!" > "$RUNTIME/cloudflared.pid"
  PUBLIC_URL=""
  for _ in $(seq 1 90); do
    PUBLIC_URL="$(grep -oEm1 'https://[A-Za-z0-9-]+\.trycloudflare\.com' "$RUNTIME/cloudflared.log" || true)"
    [[ -n "$PUBLIC_URL" ]] && break
    if ! owned_group_alive "$RUNTIME/cloudflared.pid"; then
      tail -35 "$RUNTIME/cloudflared.log" >&2 || true
      fail 'O cloudflared encerrou antes de fornecer uma URL.'
    fi
    sleep 1
  done
  if [[ -z "$PUBLIC_URL" ]]; then
    tail -35 "$RUNTIME/cloudflared.log" >&2 || true
    stop_owned_group "$RUNTIME/cloudflared.pid"
    fail 'Não foi possível obter o endereço público. Verifique a conexão com a Cloudflare.'
  fi
  rm -f "$RUNTIME/tunel-externo.txt"
fi
printf '%s\n' "$PUBLIC_URL" > "$RUNTIME/url-publica.txt"

info 'Preparando Keycloak de demonstração e configuração pública do Graduate...'
bash "$SCRIPT_DIR/02-configurar-demo.sh" "$PUBLIC_URL"

info 'Conferindo inicialização do Keycloak temporário...'
keycloak_ready=false
for _ in $(seq 1 100); do
  if curl -fsS --max-time 2 \
    'http://127.0.0.1:8081/auth/realms/graduate/.well-known/openid-configuration' \
    -o /dev/null 2>/dev/null; then
    keycloak_ready=true
    break
  fi
  if ! is_running_container graduate-demo-keycloak; then
    docker logs --tail 35 graduate-demo-keycloak >&2 || true
    fail 'O Keycloak de demonstração parou.'
  fi
  sleep 1
done
[[ "$keycloak_ready" == 'true' ]] || fail 'O Keycloak não ficou pronto. Consulte: docker logs graduate-demo-keycloak'

# Uma execução antiga controlada por ESTE script é encerrada antes de reconfigurar,
# pois o frontend precisa ser recompilado com a nova URL e o backend com novo issuer.
stop_owned_group "$RUNTIME/backend.pid"
stop_owned_group "$RUNTIME/frontend.pid"

info 'Iniciando backend e compilando frontend em segundo plano...'
: > "$RUNTIME/backend.log"
: > "$RUNTIME/frontend.log"
setsid bash "$RUNTIME/03-backend.sh" > "$RUNTIME/backend.log" 2>&1 < /dev/null &
echo "$!" > "$RUNTIME/backend.pid"
setsid bash "$RUNTIME/04-frontend.sh" > "$RUNTIME/frontend.log" 2>&1 < /dev/null &
echo "$!" > "$RUNTIME/frontend.pid"

info 'Verificando acesso local à API e à interface...'
backend_ready=false
frontend_ready=false
for _ in $(seq 1 120); do
  if curl -fsS --max-time 2 http://127.0.0.1:3000/graduate/api/v1/health \
    -o /dev/null 2>/dev/null; then backend_ready=true; fi
  if curl -fsS --max-time 2 http://127.0.0.1:5173/ \
    -o /dev/null 2>/dev/null; then frontend_ready=true; fi
  if [[ "$backend_ready" == true && "$frontend_ready" == true ]]; then break; fi
  if ! owned_group_alive "$RUNTIME/backend.pid"; then
    tail -40 "$RUNTIME/backend.log" >&2 || true
    fail 'O backend foi encerrado. Veja o log mostrado acima.'
  fi
  if ! owned_group_alive "$RUNTIME/frontend.pid"; then
    tail -40 "$RUNTIME/frontend.log" >&2 || true
    fail 'O frontend foi encerrado. Veja o log mostrado acima.'
  fi
  sleep 1
done
if [[ "$backend_ready" != true || "$frontend_ready" != true ]]; then
  printf '\nBackend pronto: %s; Frontend pronto: %s\n' "$backend_ready" "$frontend_ready" >&2
  tail -25 "$RUNTIME/backend.log" >&2 || true
  tail -25 "$RUNTIME/frontend.log" >&2 || true
  fail 'Um dos serviços não respondeu. Consulte os logs indicados acima.'
fi

SESSION_SETUP_STARTED=false
info 'Serviços locais responderam. URL HTTPS gerada:'
show_credentials
printf '\nAbra pelo celular em rede móvel para conferir login e dados.\n'
printf 'Não desligue/suspenda seu computador durante a apresentação.\n'
