# Graduate × CInCoders — Etapa 6A: feedback visual

## Escopo

Integração real do `toast` disponibilizado pelo `@cincoders/cinnamon` em duas operações existentes na página de alunos: cadastro manual e importação CSV. O `ToastContainer` já foi registrado globalmente na Etapa 5.

A notificação só é disparada quando o componente filho chama `onSaved`, isto é, após o sucesso da operação. O modal continua sendo fechado e a listagem recarregada exatamente como antes. Mantêm-se as mensagens de erro existentes nos formulários e o feedback local de importação. Não modifica serviços, banco de dados, API, segurança ou regras de triagem.

O código base é proveniente do ZIP do Graduate fornecido antes das etapas; as etapas 1–5 não alteraram `AlunosPage.tsx`. Confira `git diff` antes do commit e preserve qualquer edição posterior realizada por colegas.

## Testes para o Ubuntu

```bash
cd graduate-front
npm run build
# Com Vite, backend e Keycloak ativos, cadastrar um aluno de teste e importar um CSV válido.
# Confirmar o toast de sucesso e a atualização da lista.
cd ../graduate-back
npx vitest run tests/v2
npm run build
cd ..
git diff --check
git diff -- graduate-front/src/modules/alunos/AlunosPage.tsx
```

Esta é apenas uma integração pontual de componente Cinnamon, não uma migração integral de tabelas, formulários ou layout.
