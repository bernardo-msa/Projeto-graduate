import { describe, expect, it, vi } from 'vitest';
import { ArgumentsHost, BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { GraduateHttpExceptionFilter } from '../../src/common/filters/http-exception.filter';

function handle(error: unknown) {
  const json = vi.fn();
  const header = vi.fn().mockReturnThis();
  const status = vi.fn().mockReturnThis();
  const response = { status, header, json };
  const request = { method: 'POST', url: '/graduate/api/v1/alunos' };
  const host = { switchToHttp: () => ({ getResponse: () => response, getRequest: () => request }) } as unknown as ArgumentsHost;
  new GraduateHttpExceptionFilter().catch(error, host);
  return { body: json.mock.calls[0][0], status, header };
}

describe('CInCoders — padrão Problem Details preservando códigos HTTP', () => {
  it('retorna 409 com código CONFLICT e detalhe útil', () => {
    const result = handle(new ConflictException('Matrícula duplicada'));
    expect(result.status).toHaveBeenCalledWith(409);
    expect(result.header).toHaveBeenCalledWith('Content-Type', 'application/problem+json');
    expect(result.body).toMatchObject({ code: 'CONFLICT', detail: 'Matrícula duplicada', status: 409 });
  });
  it('retorna 403 sem converter falha de permissão em autenticação', () => {
    expect(handle(new ForbiddenException('Perfil sem permissão')).body).toMatchObject({ status: 403, code: 'ACCESS_DENIED' });
  });
  it('retorna 404 com código NOT_FOUND', () => {
    expect(handle(new NotFoundException('Aluno não encontrado')).body).toMatchObject({ status: 404, code: 'NOT_FOUND' });
  });
  it('preserva mensagens de validação do NestJS', () => {
    expect(handle(new BadRequestException(['campo inválido', 'campo ausente'])).body.detail)
      .toBe('campo inválido; campo ausente');
  });
  it('agrupa erros Zod por campo no formato esperado', () => {
    const parsed = z.object({ nome: z.string().min(3), nota: z.number() }).safeParse({ nome: 'a', nota: 'x' });
    if (parsed.success) throw new Error('O teste deveria ser inválido');
    const body = handle(parsed.error).body;
    expect(body).toMatchObject({ status: 422, code: 'VALIDATION_FAILED' });
    expect(body.errors.nome).toHaveLength(1);
    expect(body.errors.nota).toHaveLength(1);
  });
  it('não expõe detalhes de falha inesperada', () => {
    expect(handle(new Error('senha secreta interna')).body.detail).toBe('Erro interno do servidor.');
  });
});
