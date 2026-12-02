# Graduate — Integração CInCoders, Etapa 3: separação de guards

## Objetivo
O starter oficial NestJS distingue o guard de autenticação (identidade) e o guard de autorização (papéis). O Graduate concentrava ambos em `KeycloakGuard`.

## Modificações
- `src/auth/keycloak.guard.ts`: continua verificando JWT via `jose` (assinatura RS256, issuer, audience, expiração). Agora extrai os papéis validados para `request.roles`, preservando `request.actor` para a auditoria de atendimentos. Não autoriza por papel neste guard.
- `src/auth/roles.guard.ts`: guard independente que consulta os metadados `@Roles` e `@Public`, com negação padrão se nenhum papel estiver autorizado.
- `src/app.module.ts`: registra `KeycloakGuard` **antes** de `RolesGuard` como guards globais. A ordem é relevante: roles só devem ser usadas depois de validar o token.
- `tests/v2/cincoders-auth-roles.test.ts`: sete testes de permissão, rota pública, papéis padrão, metadados específicos e falha fechada.

## Compatibilidade
- Sem mudança em URLs, DTOs, respostas de sucesso, JSON de erro, Prisma ou frontend.
- Rotas sem `@Roles` continuam exigindo NEAP ou ADMIN, como no Graduate anterior.
- `@Public` dispensa os dois guards, como antes.
- `@Roles(...)` permanece funcional; `request.actor` permanece preenchido somente após token válido.

## Limitações e validação
Os testes novos exercitam o RolesGuard isoladamente. É necessário executar os testes e builds locais e testar manualmente login no Keycloak, autorização NEAP/ADMIN, resposta 403 a usuário sem papel e `/health` sem token. O funcionamento do JWT não foi testado contra um Keycloak real neste pacote.

## Próximos passos
Revisar o modelo de papéis e permissões por operação com a equipe antes de aplicar restrições diferentes por rota; não presumir que toda operação de leitura/escrita exige papéis distintos. A migração do envelope HTTP e do design system Cinnamon é separada.
