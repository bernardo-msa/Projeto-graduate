# Migração CInCoders — Etapa 4: respostas de sucesso

## Referência
`cincoders-nestjs-boilerplate-main/src/common/interceptors/transform.interceptor.ts`: o starter aplica um `TransformInterceptor` para respostas HTTP de sucesso com `{ statusCode, timestamp, path, data }`. Os erros HTTP são tratados separadamente.

## Mudanças
1. **Backend**: incorporado o `TransformInterceptor` do starter em `src/common/interceptors/transform.interceptor.ts`, registrado globalmente por `APP_INTERCEPTOR` em `AppModule`. A URL base `/graduate/api/v1` permanece igual.
2. **Frontend**: `src/services/response.ts` verifica o envelope completo antes de extrair `data`; `src/services/api.ts` usa o adaptador apenas após `response.ok`, preservando o tratamento de Problem Details da Etapa 2. Dados antigos sem envelope ainda são aceitos. Os serviços e componentes continuam recebendo os mesmos valores (`T`). Respostas HTTP 204/205 sem corpo não provocam falha de parse.
3. **Testes**: `tests/v2/cincoders-success-envelope.test.ts` cobre oito cenários, incluindo metadados, HTTP 201, compatibilidade com o cliente, dados de domínio e null.

## Compatibilidade e limites
- O **JSON bruto da API mudou**: clientes externos que não usam `useApi` precisarão ler `response.data`. Os componentes React do Graduate já usam `useApi`.
- Erros HTTP não recebem envelope de sucesso; continuam como Problem Details.
- O documento OpenAPI ainda precisa documentar o formato envelopado nas respostas de sucesso (trabalho posterior), e consumidores externos devem receber aviso dessa mudança.
- `204 No Content` não tem corpo, portanto não recebe envelope visível.
- Os testes automatizados validam a transformação e a extração do envelope, mas não substituem um teste integrado com banco de dados e Keycloak reais.

## Validação local
Na raiz do projeto, após instalar o ZIP em uma branch derivada da Etapa 3:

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

Base conhecida: 146 testes aprovados em 14 arquivos. Com oito novos testes, **154 testes em 15 arquivos** são esperados se não houver outras alterações.

## Estado da validação
A sintaxe TypeScript dos cinco arquivos foi verificada. Não foi possível executar Vitest ou os builds neste ambiente porque os ZIPs não incluem `node_modules` e não há disponibilidade garantida de instalação das dependências. **Os resultados precisam ser confirmados no Ubuntu antes do commit.**
