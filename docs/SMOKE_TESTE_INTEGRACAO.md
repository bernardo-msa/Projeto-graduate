# Roteiro de validação integrada (manual, sem dados reais)

**Objetivo:** cobrir o que a CI unitária não garante. Execute apenas sobre a
base de demonstração; faça backup antes de testar importações ou registros.

1. Execute PostgreSQL e Keycloak da maneira já usada no projeto; confirme
   `docker ps` e o health check do PostgreSQL.
2. Inicie o NestJS (`cd graduate-back && npm run dev`) e o Vite
   (`cd graduate-front && npm run dev`) em terminais distintos.
3. Abra `http://localhost:5173`, autentique pelo Keycloak com usuário fictício
   autorizado e confira o painel e a lista de alunos.
4. Confira aluno detalhado, disciplinas, cursos, atendimentos e indicadores,
   inclusive quando listas estão vazias.
5. Cadastre um aluno fictício com matrícula única. Verifique a notificação
   Cinnamon, a listagem e a persistência ao recarregar a página.
6. Faça uma importação CSV fictícia válida e, separadamente, teste uma matrícula
   duplicada para validar resposta de erro sem duplicação parcial.
7. Em DevTools → Network, verifique respostas de sucesso com
   `{statusCode,timestamp,path,data}` e resposta 401 sem JWT.
8. Teste uma sessão expirada: deve renovar antes de requisitar; para GET 401,
   uma única tentativa de renovação e repetição. Para POST, não deve repetir
   automaticamente (risco de duplicar operações).
9. Teste usuário sem `NEAP` nem `ADMIN`: deve ser bloqueado na aplicação e no
   backend. Sem uma matriz de permissões oficial, **não inferir** diferenças
   entre os papéis `NEAP` e `ADMIN`.
10. Confira console e Network para erros de CORS, requests repetidas e falhas
    de autenticação. Documente data, ambiente e resultados da execução.

Este checklist não foi executado automaticamente neste pacote.
