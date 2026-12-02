#!/usr/bin/env bash
# Gera SQL de baseline a partir do schema com a PRÓPRIA versão do Prisma.
# Não aplica SQL, não altera o banco e não modifica o Compose automaticamente.
set -euo pipefail
cd "$(dirname "$0")/.."
name="${1:-20261202_baseline_graduate}"
if [[ ! "$name" =~ ^[0-9]{8,14}_[a-z0-9_]+$ ]]; then
  echo 'Nome inválido. Use YYYYMMDD_nome, por exemplo 20261202_baseline_graduate.' >&2
  exit 1
fi
if [ -d "prisma/migrations/$name" ]; then
  echo "Migration já existe: prisma/migrations/$name" >&2
  exit 1
fi
mkdir -p "prisma/migrations/$name"
if ! npx --no-install prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script > "prisma/migrations/$name/migration.sql"; then
  rm -rf "prisma/migrations/$name"
  echo 'Falha ao gerar o SQL; nada foi aplicado ao banco.' >&2
  exit 1
fi
printf 'provider = "postgresql"\n' > prisma/migrations/migration_lock.toml
echo "Baseline GERADA (ainda não aplicada): prisma/migrations/$name/migration.sql"
echo 'REVISE a SQL e o procedimento em docs/BASELINE_PRISMA_SEGURA.md.'
echo 'NÃO execute migrate deploy sobre banco existente sem verificar e registrar a baseline.'
