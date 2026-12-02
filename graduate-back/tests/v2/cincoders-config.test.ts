import { describe, expect, it } from 'vitest';
import { validateEnv } from '../../src/config/env.validation';

const environment = () => ({
  DATABASE_URL: 'postgresql://localhost:5432/graduate',
  KEYCLOAK_ISSUER: 'http://localhost:8080/realms/graduate',
  KEYCLOAK_AUDIENCE: 'graduate-api',
  FRONTEND_ORIGIN: 'http://localhost:5173',
});

describe('CInCoders — validação fail-fast do ambiente Graduate', () => {
  it('preserva a configuração válida', () => {
    const env = environment();
    expect(validateEnv(env)).toBe(env);
  });
  it('recusa variável obrigatória ausente', () => {
    const env = environment() as Record<string, unknown>;
    delete env.DATABASE_URL;
    expect(() => validateEnv(env)).toThrow('DATABASE_URL');
  });
  it('rejeita porta inválida', () => {
    expect(() => validateEnv({ ...environment(), PORT: 'abc' })).toThrow('PORT');
  });
  it('aceita porta válida', () => {
    expect(validateEnv({ ...environment(), PORT: '3000' }).PORT).toBe('3000');
  });
});
