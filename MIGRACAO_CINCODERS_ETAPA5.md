# Etapa 5 — Base visual Cinnamon

## Escopo desta entrega

Esta etapa **não é a migração visual completa**: introduz a infraestrutura de Tailwind CSS 4 e do design system `@cincoders/cinnamon` no frontend, sem substituir as telas de negócio e o layout atual.

Referência analisada: `cincoders-reactjs-boilerplate-main.zip` enviado pelo usuário. O starter usa `@cincoders/cinnamon` versão `^2.2.0`, `@tailwindcss/vite` e `tailwindcss` versão `^4.1.18`, importa `@cincoders/cinnamon/cinnamon.css` e monta `ToastContainer` no provedor global.

### Arquivos modificados

- `graduate-front/package.json`: adiciona dependências Cinnamon e Tailwind CSS 4.
- `graduate-front/vite.config.ts`: ativa plugin oficial Tailwind no Vite.
- `graduate-front/src/cinnamon.css`: importa Tailwind e estilos Cinnamon, mantendo estilos atuais separados.
- `graduate-front/src/main.tsx`: importa a nova folha antes de `styles.css`.
- `graduate-front/src/app/provider.tsx`: monta `ToastContainer` global dentro do `AuthProvider`.

### Dependências e validação

**Não foi possível resolver as dependências neste ambiente:** `npm install --package-lock-only` falhou com `EAI_AGAIN` no registro npm. Por isso, não é fornecido `package-lock.json` falso ou desatualizado. No computador do desenvolvedor execute `npm install` na pasta `graduate-front` para atualizar o lockfile e baixar os pacotes. Registre o lockfile gerado junto do commit.

1. `cd graduate-front && npm install`
2. `npm run build`
3. `cd ../graduate-back && npx vitest run tests/v2 && npm run build`
4. Volte à raiz: `git diff --check && git status`
5. Abra a aplicação em navegador: confira login, menu, tabelas, formulários e toasts. A nova importação de Tailwind pode alterar *resets* e pequenas propriedades visuais, ainda que os builds passem.

**Os 154 testes existentes do backend não exercitam o layout e o CSS.** Não foram acrescentados testes nesta etapa. Não faça commit se houver erro de instalação ou regressão visual.

### O que fica para a continuação

A migração de `Layout.tsx` para `PageWithAuth`, tabelas, diálogos e componentes de formulário Cinnamon não foi realizada porque exige mudanças coordenadas de navegação, permissões e comportamento visual. A próxima etapa deve ser realizada com capturas antes/depois e testes reais de navegação, preservando a interface funcional do NEAP. Não se recomenda copiar o `PageCin` do starter diretamente: contém links e roles específicos daquele projeto.
