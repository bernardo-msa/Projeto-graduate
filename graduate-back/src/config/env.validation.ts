/**
 * Validação fail-fast inspirada no starter CInCoders NestJS.
 * Preserva as variáveis e a semântica exigidas pelo Graduate atual.
 */
export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const required = ['DATABASE_URL', 'KEYCLOAK_ISSUER', 'KEYCLOAK_AUDIENCE', 'FRONTEND_ORIGIN'];
  const missing = required.filter((name) => !config[name]);
  if (missing.length) {
    throw new Error(`Variáveis obrigatórias ausentes: ${missing.join(', ')}`);
  }
  const port = config.PORT;
  if (port !== undefined && port !== '') {
    const value = Number(port);
    if (!Number.isInteger(value) || value < 1 || value > 65535) {
      throw new Error('PORT deve ser um inteiro entre 1 e 65535');
    }
  }
  return config;
}
