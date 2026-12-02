import { registerAs } from '@nestjs/config';

/** Namespace de documentação, no padrão de composição do starter NestJS. */
export default registerAs('swagger', () => ({
  title: 'Graduate API — MVP',
  description: 'API do NEAP. Rotas acadêmicas exigem JWT Keycloak.',
  version: '0.1.0',
  path: 'api/docs',
}));
