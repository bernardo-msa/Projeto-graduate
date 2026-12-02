import { describe, expect, it, vi } from 'vitest';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { firstValueFrom, of } from 'rxjs';
import { TransformInterceptor } from '../../src/common/interceptors/transform.interceptor';
import { isApiEnvelope, unwrapApiResponse } from '../../../graduate-front/src/services/response';

const requestPath = '/graduate/api/v1/alunos?cursoId=42';

async function intercept<T>(data: T, statusCode = 200) {
  const context = {
    switchToHttp: () => ({
      getRequest: () => ({ url: requestPath }),
      getResponse: () => ({ statusCode }),
    }),
  } as unknown as ExecutionContext;
  const next = { handle: vi.fn(() => of(data)) } as unknown as CallHandler<T>;
  return firstValueFrom(new TransformInterceptor<T>().intercept(context, next));
}

describe('CInCoders — envelope de sucesso e compatibilidade do cliente', () => {
  it('inclui statusCode, timestamp, path e data para listagens', async () => {
    const alunos = [{ id: 'a1', nome: 'Ana' }];
    const response = await intercept(alunos);
    expect(response).toMatchObject({ statusCode: 200, path: requestPath, data: alunos });
    expect(Number.isNaN(Date.parse(response.timestamp))).toBe(false);
    expect(unwrapApiResponse(response)).toEqual(alunos);
  });

  it('preserva o código HTTP 201 para criação', async () => {
    const aluno = { id: 'novo' };
    expect(await intercept(aluno, 201)).toMatchObject({ statusCode: 201, data: aluno });
  });

  it('preserva campos de dados do domínio sem transformação', async () => {
    const result = { importados: 2, mensagens: ['OK'], data: { extra: true } };
    expect(unwrapApiResponse(await intercept(result))).toEqual(result);
  });

  it('mantém suporte a respostas anteriores sem envelope', () => {
    const original = [{ id: 'a' }];
    expect(unwrapApiResponse(original)).toBe(original);
    expect(unwrapApiResponse({ id: 'a', nome: 'Ana' })).toEqual({ id: 'a', nome: 'Ana' });
  });

  it('não confunde objeto do domínio que tenha um campo data com envelope', () => {
    const domain = { data: [1, 2], total: 2 };
    expect(isApiEnvelope(domain)).toBe(false);
    expect(unwrapApiResponse(domain)).toBe(domain);
  });

  it('não interpreta erros HTTP como respostas de sucesso', () => {
    const error = { statusCode: 409, timestamp: new Date().toISOString(), path: '/a', data: null };
    expect(isApiEnvelope(error)).toBe(false);
    expect(unwrapApiResponse(error)).toBe(error);
  });

  it('recusa envelopes incompletos ou falsificados com data', () => {
    const candidate = { statusCode: 200, timestamp: 'invalido', path: '/a', data: [1] };
    expect(isApiEnvelope(candidate)).toBe(false);
    expect(unwrapApiResponse(candidate)).toBe(candidate);
  });

  it('preserva valores nulos transportados pelo interceptor', async () => {
    const response = await intercept(null);
    expect(response.data).toBeNull();
    expect(unwrapApiResponse(response)).toBeNull();
  });
});
