# Rodada final de correções — Graduate × CInCoders

Base: ZIP da `main` enviado em 02/12/2026, após PR #12.

## Entregas efetivas

- **Sessão frontend:** renovação quando token faltante ou a expirar em 30 s;
  renovação compartilhada entre chamadas simultâneas; em HTTP 401, uma
  renovação + uma repetição **apenas** para GET/HEAD (não repete escritas).
- **Testes frontend:** dez testes usando o runner nativo do Node 24, sem adicionar
  dependências. Cobrem tokens, 401, concorrência e envelope HTTP.
- **CI do GitHub:** dois jobs com `npm ci`, testes, builds e `npm audit`
  para dependências de produção (bloqueio severidade >= alta).
- **Docker desenvolvimento:** `npm ci` com `package-lock.json` nos dois
  Dockerfiles. Não há alteração em volume de dados nem no Compose existente.
- **Prisma:** script para *gerar* baseline SQL reproduzível sem conectar ao
  banco, mais guia de validação/aplicação para banco novo ou já povoado.
- **README:** atualização para o estado pós-PR #12 e instruções verificáveis.

## Pendências que não devem ser escondidas

1. A baseline Prisma **não foi gerada nem aplicada neste ambiente**: sem
   binário Prisma disponível e sem acesso ao registro npm. O script precisa
   ser executado no ambiente do desenvolvedor, revisado e validado em banco
   descartável. `compose.yml` permanece em `db push` por segurança.
2. Não há testes end-to-end reais com PostgreSQL/Keycloak iniciados pela CI;
   os testes novos são de cliente HTTP sem rede real. O ambiente integrado
   foi previamente verificado pelo usuário para login, leitura e notificações.
3. O Docker existente continua como ambiente **de desenvolvimento**, não
   imagem de deploy: para produção são necessários build estático do frontend,
   configuração runtime, HTTPS, gestão de secrets e perfil sem seeds.
4. A autorização por ação (NEAP/ADMIN) depende de definição formal de papéis;
   não é correto inventar permissões ou restringir ações sem regra aprovada.
5. Não foram incluídos linters novos (a `main` não tem configuração lint).
   A CI verifica tipos via build e testes, mas não afirma executar lint.

## Validações recomendadas (Ubuntu / Node 24)

```bash
cd graduate-front
npm ci
npm test
npm run build
npm audit --omit=dev
cd ../graduate-back
npm ci
npm run prisma:generate
npx vitest run tests/v2
npm run build
cd ..
git diff --check
```

Para as builds locais, preserve os `.env` existentes, sem incluí-los no Git.
Se não existirem, copie os modelos `.env.example`. Não execute migrações em
base existente antes de revisar `docs/BASELINE_PRISMA_SEGURA.md`.
