# Graduate — MVP de Acompanhamento Acadêmico / NEAP

Projeto acadêmico da disciplina de Desenvolvimento de Software (CIn/UFPE), voltado ao acompanhamento acadêmico pelo NEAP. A aplicação usa NestJS, React/Vite, Prisma/PostgreSQL, Keycloak e componentes Cinnamon. A `main` foi comparada com os boilerplates oficiais dos CInCoders e recebeu adaptações arquiteturais progressivas (PR #12). Não é uma cópia integral dos starters.

**Status (02/12/2026):** aplicação executada localmente e integração Keycloak/backend/frontend/PostgreSQL verificada no fluxo de consulta de alunos; **154 testes backend aprovados** na última execução relatada pela equipe. Esta rodada adiciona testes de sessão/contrato frontend e uma pipeline GitHub Actions, cuja execução no GitHub ainda precisa ser verificada.

## O que já foi implementado

- Login via Keycloak (OIDC no frontend, verificação JWT no backend) e restrição de acesso por papel `NEAP`/`ADMIN`.
- Cadastro manual e busca/filtros de alunos, incluindo curso, matrícula, CR e créditos.
- Importação em lote de **CSV simples** para alunos (sem histórico) — não é sincronização SIGAA.
- Prontuário com histórico de tentativas, progresso em créditos e atendimentos feitos pelo NEAP.
- Resumo do painel, cursos e matrizes, disciplinas e contagens de tentativas/aprovações/reprovações.
- **Triagem EP exclusivamente indicativa** quando há duas ou mais reprovações na mesma disciplina obrigatória. Outros critérios não são inferidos a partir de dados parciais.
- Base PostgreSQL com Prisma, seed fictício e duas maneiras de inicializar os serviços.

## Pré-requisitos

Docker Desktop/Engine com `docker compose`, Node.js **24** e npm (o backend NestJS também roda no Node 24). Baixe tudo da raiz desta pasta.

## Modo A — iniciar somente a infraestrutura no Docker (mais didático)

No terminal 1, dentro de `graduate-mvp/`:

```bash
docker compose up -d
```

No terminal 2:

```bash
cd graduate-back
cp .env.example .env
npm ci
npm run prisma:generate
npm run db:push
npm run db:seed
npm run dev
```

No terminal 3, a partir da raiz do projeto:

```bash
cd graduate-front
cp .env.example .env
npm ci
npm run dev
```

Acesse **http://localhost:5173**. Clique em **Entrar com Keycloak**. Credenciais locais de exemplo: `neap.demo` / `neap12345`. Não use essa senha nem esses dados em ambiente real.

Outros endereços: API em `http://localhost:3000/graduate/api/v1`, health check público em `/graduate/api/v1/health`, Swagger em `http://localhost:3000/api/docs` (requisições acadêmicas exigem Bearer token), console Keycloak em `http://localhost:8080` (`admin` / `admin_dev` só para desenvolvimento).

**Migrações:** a base existente ainda foi criada por `prisma db push`. Não execute `prisma migrate deploy` ou `migrate resolve` sobre dados existentes sem planejamento. Consulte `docs/BASELINE_PRISMA_SEGURA.md` para gerar uma baseline sem alterar o banco e validar sua aplicação com backup e banco descartável.

## Modo B — tudo com Docker Compose

Se preferir evitar instalar as dependências Node no computador:

```bash
docker compose --profile app up --build
```

Acesse `http://localhost:5173`. Este modo é **desenvolvimento local**: os Dockerfiles agora usam `npm ci` com os lockfiles, mas o Compose ainda executa `db push` e seed de dados fictícios. Requer internet para baixar imagens e dependências; não deve ser usado como implantação de produção.

Para desligar:

```bash
docker compose --profile app down
```

**Não use `down -v` sem querer apagar os dados de desenvolvimento** (remove volumes).

## Estrutura de pastas

```text
graduate-mvp/
├── compose.yml                      # PostgreSQL, Keycloak e app opcional
├── infra/keycloak/graduate-realm.json
├── graduate-back/
│   ├── prisma/schema.prisma         # Tabelas e relações do banco
│   ├── prisma/seed.ts               # Alunos/disciplina fictícios
│   └── src/
│       ├── main.ts, app.module.ts
│       ├── auth/                     # Proteção por JWT e papéis
│       ├── common/                   # DTOs Zod e triagem
│       ├── database/                 # PrismaService
│       └── modules/                  # alunos, cursos, disciplinas, painel
├── graduate-front/
│   ├── src/app/                     # AuthProvider, rotas
│   ├── src/components/              # Interface compartilhada
│   ├── src/hooks/                   # useAsync
│   ├── src/services/                # fetch com token
│   ├── src/modules/                 # uma pasta para cada domínio
│   └── src/styles.css               # Identidade visual inspirada no protótipo
├── exemplo-importacao.csv
├── referencias/prototipo-original.html
└── docs/GUIA_COMPLETO.md            # Explicação didática, arquivo a arquivo
```

## Testes e CI

```bash
# Raiz do projeto
cd graduate-back && npm ci && npm run prisma:generate && npx vitest run tests/v2 && npm run build
cd ../graduate-front && npm ci && npm test && npm run build
```

Há um workflow de CI em `.github/workflows/graduate-ci.yml` para executar testes, builds e auditoria de dependências a cada Pull Request. O job frontend usa testes com o runner nativo do Node 24. Os testes backend anteriormente executados pela equipe somaram 154 cenários; os testes frontend são complementares, não substitutos de E2E real.

## O que não foi implementado

Integração real com SIGAA, cadastro automático de currículos e pré-requisitos, cálculo institucional completo do CR a partir de *todos* os históricos, revisão/aprovação formal de EP, relatórios institucionais, observabilidade de produção, paginação para grandes bases e automação end-to-end com banco e Keycloak reais na CI. O MVP é para estudo em base fictícia, **não** para colocar dados reais de estudantes em produção.

## Observações importantes

O protótipo HTML original continha elementos ilustrativos (por exemplo, números como 342 estudantes, status de sincronização SIGAA e aprovação de EP) e até uma simulação de sincronização com `alert()`; **eles não significam que o sistema já dispõe dessas integrações**. A interface nova mostra contagens reais da base demonstrativa.

Os materiais enviados citam resoluções distintas para Estudos Planejados. É obrigatório conferir com o NEAP qual regulamento efetivamente se aplica antes de interpretar critérios automaticamente. Nenhuma regra foi considerada uma deliberação institucional.

Nunca publique o arquivo `.env` com segredos, nem utilize o CSV fictício como informação institucional. Consulte `docs/GUIA_COMPLETO.md` antes de alterar código.

## Migração CInCoders e correções finais

Documentação das etapas em `docs/MIGRACAO_CINCODERS*` e `MIGRACAO_CINCODERS_ETAPA5.md`; auditoria final em `docs/AUDITORIA_CORRECOES_FINAIS.md`. As escolhas preservam o contrato existente do Graduate. A autorização por papel e as regras acadêmicas devem ser validadas pela equipe/NEAP antes de uso real.

## Documentações consultadas

- https://cincoders-nestjs-starterkit.vercel.app/docs/setup/quick-start
- https://cincoders-nestjs-starterkit.vercel.app/docs/architecture/overview
- https://cincoders-nestjs-starterkit.vercel.app/docs/guides/module-scaffolding
- https://cincoders-reactjs-starterkit.vercel.app/docs/setup/quick-start
- https://cincoders-reactjs-starterkit.vercel.app/docs/architecture/overview
- https://cincoders-reactjs-starterkit.vercel.app/docs/guides/module-scaffolding

> Nota: a landing page do NestJS menciona TypeORM, mas as instruções internas atualizadas de setup, módulos e migrations descrevem Prisma. Este projeto usa Prisma.
