# Integração CInCoders — Etapa 2: respostas de erro

Base: os ZIPs do Graduate e dos starters NestJS/React CInCoders enviados em 02/12/2026, com Etapa 1 aplicada.

## Alterações

- `graduate-back/src/common/filters/http-exception.filter.ts`: filtro de exceção global baseado no padrão Problem Details (RFC 7807) do boilerplate NestJS, usando tipos/códigos já presentes no starter. Adapta `ZodError` à API `issues` do Zod 4. Não copia os URLs de exemplo (`{{PROJECT_NAME}}.example`).
- `graduate-back/src/app.module.ts`: registra o filtro com `APP_FILTER`.
- `graduate-front/src/services/api.ts`: reconhece o campo `detail` do novo formato e continua aceitando o campo legado `message`.
- `graduate-back/tests/v2/cincoders-problem-details.test.ts`: seis testes de comportamento do filtro.

## Compatibilidade

Os corpos das respostas **bem-sucedidas** permanecem inalterados; o prefixo `/graduate/api/v1`, autenticação JWT Keycloak, DTOs e schema Prisma também permanecem. Respostas **com erro** passam a usar `application/problem+json`, com campos `type`, `title`, `status`, `detail`, `instance`, `code`, `timestamp` e, em erros Zod, `errors`. Clientes externos que dependam do campo `message` em erros deverão ser atualizados. O frontend Graduate foi adaptado.

## Pendências explícitas

- TransformInterceptor (envelope em respostas bem-sucedidas): exige migração conjunta de consumidores; não incluído nesta etapa.
- Autorização por papel, componentes Cinnamon e CI: ainda requerem análise/adaptação específica.
- Testes unitários não substituem testes de integração com Postgres, Keycloak e ambiente Docker.

## Validação local

```bash
cd graduate-back
npx vitest run tests/v2
npm run build
cd ../graduate-front
npm run build
cd ..
git diff --check
git status
```

A implantação deve ocorrer em uma branch nova a partir do commit da Etapa 1. Não realizar merge antes das verificações acima.
