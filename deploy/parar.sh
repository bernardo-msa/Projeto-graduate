#!/usr/bin/env bash
# Para o deploy de demonstração. Mantém o banco (volume). Para apagar tudo: bash deploy/parar.sh --apagar-dados
set -euo pipefail
DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ARGS=()
[[ "${1:-}" == "--apagar-dados" ]] && ARGS+=(-v)
docker compose -f "$DEPLOY_DIR/compose.deploy.yml" --env-file "$DEPLOY_DIR/.gerado/deploy.env" down "${ARGS[@]}"
