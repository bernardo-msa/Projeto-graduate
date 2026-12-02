# Graduate — adaptação dos testes após o merge de 02/12/2026

## Escopo

Base fornecida: `graduate-analise.zip`, com os códigos do backend/frontend e as suítes V1/V2. A última execução informada pelo usuário tinha **110 testes aprovados e 11 falhas**, em quatro arquivos da suíte V2. As mudanças preservam o código de produção recebido e procuram atualizar os testes para os novos contratos introduzidos pelos colegas.

## Arquivos alterados

1. `graduate-back/tests/v2/registro-tentativas.test.ts` — mock do aluno agora fornece `curso`, `tentativas`, `creditosConcluidos` e `cr`; mock de `$transaction` chama a função interativa com o contexto transacional. Mantém as verificações de persistência, rejeição de dados e conversão do erro P2002.
2. `graduate-back/tests/v2/servicos-adicionais.test.ts` — adequa os mocks à nova transação e à consulta prévia de matrículas. Acrescenta dois casos: matrícula já cadastrada antes da transação e consulta única de todas as matrículas.
3. `graduate-back/tests/v2/auditoria-cenarios-parciais.test.ts` — adapta o cenário TEN-14 à transação interativa, sem abandonar a asserção de frequência `null`.
4. `graduate-back/tests/v2/lacunas-triagem.test.ts` — o cenário EP-10 passa a conferir o novo comportamento da equipe: uma aprovação suspende a sinalização de `POSSIVEL_EP` daquele componente, mas **não apaga as duas reprovações do histórico**, nem sua evidenciação. Essa alteração de regra requer validação funcional da equipe/NEAP; não é apenas uma correção de mock.

## Novo arquivo

5. `graduate-back/tests/v2/indicadores-transacao.test.ts` — seis testes de regressão do novo fluxo: aprovação e indicadores na mesma transação, não duplicação de créditos por disciplina, preservação de indicadores em `CURSANDO`, limite de créditos do curso, propagação de falha na atualização e conversão de P2002 dentro da transação.

## Verificações realizadas neste ambiente

- Inspeção do código-fonte, schema Prisma e dos testes: concluída.
- Análise de sintaxe dos cinco arquivos TypeScript por parser oficial do TypeScript: **sem erros sintáticos**.
- Execução de Vitest / build NestJS / build Vite: **não realizada**. As dependências `node_modules` não vieram no ZIP, e `npm ci` não concluiu neste ambiente. Não há confirmação de testes verdes até executá-los no Ubuntu do projeto.
- Número esperado de testes da V2 após acrescentar oito testes: **129**, desde que não sejam adicionados outros testes simultaneamente.

## Aplicação e validação no Ubuntu

Na raiz do seu repositório, e na branch `fix/testes-apos-atualizacao`, descompacte o pacote de alterações mantendo os caminhos. Os arquivos do ZIP substituem somente os quatro testes indicados e acrescentam um quinto.

```
cd graduate-back
npx vitest run tests/v2
npm run build
cd ../graduate-front
npm run build
cd ..
git diff --check
git status
```

Somente após obter resultados satisfatórios, revise `git diff`, faça commit e abra um PR. Não incorpore diretamente na `main`.

## Questões de negócio que continuam abertas

- **EP-10 / triagem:** a classificação passou de `POSSIVEL_EP` para `ATENCAO` quando houve aprovação posterior. O teste atualizado documenta a regra **atualmente codificada**, não uma aprovação normativa do NEAP. A equipe deve ratificar o critério antes de declarar concluída a validação de negócio.
- **CR acadêmico:** a nova fórmula de média ponderada por créditos e o modo de lidar com repetências devem ser confrontados com o regulamento da instituição. Estes testes verificam o comportamento implementado, não sua adequação normativa.
- **Atomicidade real:** mocks de transação demonstram chamadas e propagação de erros, mas não substituem teste de integração com PostgreSQL para comprovar rollback efetivo.
- **Documentação histórica:** números e percentuais da Sprint 3 referem-se ao estado anterior ao merge recente. Não os sobrescreva antes da execução local atualizada.
