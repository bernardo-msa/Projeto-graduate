# Graduate × CInCoders — comparação dos starters oficiais e plano de alinhamento

**Base de comparação:** `cincoders-nestjs-boilerplate-main.zip`, `cincoders-reactjs-boilerplate-main.zip` e snapshot `graduate-mvp-completo.zip` fornecidos pela equipe. **Data de auditoria:** 02/12/2026.

## Diagnóstico

O Graduate **já compartilha a arquitetura principal** dos starters: NestJS 11, módulos de domínio, injeção de dependências, Prisma, DTOs baseados em Zod, autenticação com JWT Keycloak e frontend React 18/Vite/OIDC com camada de serviços, hooks e provider. Não é necessário reconstruir o projeto do zero.

O starter NestJS, porém, difere na **forma do contrato HTTP**, no tratamento global de exceções (Problem Details), no envelope de sucesso, na organização de configuração, nas convenções de migração Prisma e nas práticas de CI/teste. O starter React usa `@cincoders/cinnamon`, layouts `PageCin`, roteamento e autorização por rota/ação, além de políticas explícitas de recuperação de sessão. Essas diferenças não podem ser eliminadas por mera cópia de arquivos.

| Área | Starter CInCoders | Graduate recebido | Decisão |
|---|---|---|---|
| Monólito modular | `src/modules`, controller/service/DTO | Módulos de alunos, cursos, disciplinas, painel | **Preservar** |
| Prisma | `PrismaService`, migrations versionadas, Prisma 5 no starter | Prisma 6, schema + `db push` na inicialização local | **Migração de schema separada**; não fazer downgrade |
| DTO e validação | `nestjs-zod` | `nestjs-zod` + Zod | **Preservar**, rever organização por módulo futuramente |
| Autenticação | JWKS/Keycloak, guard e papéis | Guard próprio verificando JWT, issuer, audience e roles | **Preservar proteção atual**; equivalência de papéis deve ser auditada |
| Configuração | `ConfigModule`, `validateEnv`, namespaces | Validação inline no `AppModule` | **Alinhado nesta etapa**: extraído `validateEnv`, namespace Swagger |
| Endpoints | URI versioning, prefixo configurável, respostas com envelope | `/graduate/api/v1` e JSON direto | **Não alterar sem migração simultânea do frontend e testes** |
| Erros HTTP | Problem Details (`application/problem+json`) | Respostas padrão NestJS | **Adiar** até ter contrato e testes de integração |
| Frontend | `AppProvider`, `ErrorBoundary` global e por rota | `AppProvider` OIDC, sem boundaries | **Alinhado nesta etapa** sem dependências novas |
| Design system | `@cincoders/cinnamon`, `PageCin`, Tailwind | CSS/`Layout` próprios do Graduate | **Etapa separada de UI**; não copiar CSS/componentes arbitrariamente |
| Autorização visual | RBAC por rota (`PageCin`) e `<Can>` | Checagem de roles no App | **Equivalente parcialmente**, parametrizar depois |
| HTTP frontend | Cliente `fetchApi` central com refresh, retry em 401 | `useApi` central com `signinSilent` em token expirado | **Preservar**; adicionar teste antes de mudar retry ou sessão |
| Testes | Vitest, testes de módulo e e2e | Vitest: 129 testes aprovados segundo execução anterior informada | **Preservar v1 e v2**, teste novo para config nesta etapa |
| CI | GitLab CI, lint e quality gates | GitHub e scripts locais | **Requer configuração específica do repositório**, não copiar `.gitlab-ci` cegamente |

## Modificações aplicadas no pacote — integração segura (etapa 1)

1. `graduate-back/src/config/env.validation.ts` (novo): validação fail-fast de variáveis exigidas e de `PORT`; conserva nomes existentes.
2. `graduate-back/src/config/swagger.config.ts` (novo): namespace de configuração para Swagger.
3. `graduate-back/src/app.module.ts`: `ConfigModule.forRoot` importa `validateEnv` e `swaggerConfig`, sem alterar módulos de domínio nem guard global.
4. `graduate-back/src/main.ts`: valores de CORS/Swagger/porta via `ConfigService`, sem modificar prefixo nem formato de API.
5. `graduate-front/src/components/ErrorBoundary.tsx` (novo): isolamento de falhas de renderização sem bibliotecas externas.
6. `graduate-front/src/app/provider.tsx`: boundary global em torno do provedor OIDC.
7. `graduate-front/src/app/App.tsx`: boundary com `resetKey` por rota, mantendo páginas e controle atual de acesso.
8. `graduate-back/tests/v2/cincoders-config.test.ts` (novo): quatro testes para configuração válida, variáveis ausentes e portas.

**Nenhuma mudança no schema Prisma, nos serviços acadêmicos, no Keycloak, nos endpoints ou na resposta HTTP.** O objetivo é alinhar as camadas transversais sem afetar os testes históricos e o fluxo de uso.

## Pendências para alinhamento INTEGRAL (não incluídas no pacote)

1. **Contratos de API:** escolher e documentar se haverá envelope de resposta, Problem Details e URI versioning nativo; migrar backend, `useApi`, services e testes **na mesma mudança**.
2. **Cinnamon e layout:** instalar pacote/versionamento compatível; migrar primeiro uma tela representativa, comparar acessibilidade/estilos e só depois migrar demais componentes. Não remover a identidade visual NEAP sem validação da equipe.
3. **RBAC no React:** centralizar `Roles` e `useAuthorization` e proteger páginas e ações; manter guard do backend como decisão definitiva de segurança.
4. **Persistência:** planejar migrações Prisma com dados existentes, comparar `schema.prisma`, testar banco limpo e banco atualizado. Evitar substituir `db push` por `migrate deploy` sem baseline de migração.
5. **Pipeline:** criar CI para GitHub (testes backend, build backend e frontend, checagem de migrations); não copiar workflows GitLab sem adaptação.
6. **Sessão OIDC:** implementar e testar refresh single-flight/retry de 401 somente se a experiência atual apresentar defeito.
7. **Ambiente:** manter segredos fora de commits; o Compose atual contém credenciais de **desenvolvimento**, que devem ser trocadas antes de qualquer implantação real.

## Aplicação e validação

Trabalhe em branch nova baseada na `main` atual. Faça backup/commit de alterações locais antes de extrair. O pacote contém apenas arquivos adicionados/alterados, mantendo a estrutura relativa à raiz `graduate-mvp`.

```bash
cd ~/Downloads/Graduate_MVP_Projeto_Completo/graduate-mvp
git status
git switch -c feat/alinhamento-cincoders-etapa1
unzip -o ~/Downloads/graduate-cincoders-etapa1.zip -d .
cd graduate-back
npm ci
npx prisma generate
npx vitest run tests/v2
npm run build
cd ../graduate-front
npm ci
npm run build
cd ..
git diff --check
git status
```

**Critério de aceite:** testes existentes e os quatro novos passam; ambos os builds concluem; `GET /graduate/api/v1/health` continua funcionando; login, navegação, cadastro, triagem e importação funcionam no ambiente local. Os builds não substituem teste manual de Keycloak/Prisma.

**Limite da verificação nesta análise:** os arquivos foram inspecionados e submetidos a verificação sintática TypeScript/TSX, mas não foi possível executar `npm ci`, builds e Vitest no ambiente de preparação por falta de pacotes no cache npm. A validação integral depende da execução local antes de qualquer merge.
