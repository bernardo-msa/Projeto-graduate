# Baseline Prisma — procedimento seguro (não automático)

A versão `main` recebida contém `prisma/schema.prisma`, mas **nenhuma** migration
versionada. O banco PostgreSQL de demonstração do usuário já existe. Por isso,
este pacote **não executa `migrate deploy`, `migrate reset`, `db push` ou `resolve`**.

## 1. Gerar SQL com a versão do Prisma do projeto

No diretório `graduate-back`:

```bash
npm ci
npm run prisma:generate
bash scripts/gerar-baseline-prisma.sh
```

O script gera `prisma/migrations/20261202_baseline_graduate/migration.sql`
e `migration_lock.toml` a partir do schema, com o comando Prisma
`migrate diff --from-empty --to-schema-datamodel`. Revise esse SQL e versione
ambos os arquivos. **O script não toca na base.**

## 2. Verificar primeiro em banco NOVO, descartável

Aponte `DATABASE_URL` para um banco PostgreSQL **vazio e descartável**;
execute `npx prisma migrate deploy`, `npx prisma migrate status` e
`npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code`.
Confirme que as tabelas e os índices coincidem com o schema.

## 3. Banco EXISTENTE com dados

1. Faça backup (`pg_dump`) e identifique o estado atual do schema.
2. Compare o banco real com o schema versionado:

   ```bash
   npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code
   ```

3. **Somente se não houver diferença estrutural**, registre que a baseline já
   está aplicada, sem executar suas instruções `CREATE TABLE` novamente:

   ```bash
   npx prisma migrate resolve --applied 20261202_baseline_graduate
   npx prisma migrate status
   ```

4. Se houver diferenças, não execute `resolve` por conveniência. Inspecione o
diff e planeje migrations incrementais de verdade. Não apague nem recrie tabelas
com dados sem uma migração aprovada pela equipe.

## 4. Compose e dados fictícios

O `compose.yml` da `main` continua intencionalmente no modo de desenvolvimento
com `prisma db push` e seed. **Não alteramos o comando automático**: fazer a
troca agora, sem baseline aplicada no banco do usuário, poderia impedir a
inicialização. Depois de aplicar e registrar a baseline em todas as bases,
altere o fluxo compartilhado para `prisma migrate deploy` e execute seed
**apenas** quando desejar dados de demonstração, nunca em produção.

Este guia é um roteiro; deve ser validado no PostgreSQL real antes da adoção.
