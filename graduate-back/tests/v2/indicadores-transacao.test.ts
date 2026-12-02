import { describe, expect, it, vi } from 'vitest';
import { Prisma } from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import { AlunosService } from '../../src/modules/alunos/alunos.service';
import type { PrismaService } from '../../src/database/prisma.service';

const DISC = '22222222-2222-4222-8222-222222222222';
const CURSO = '11111111-1111-4111-8111-111111111111';
const dto = {
  disciplinaId: DISC, periodo: '2026.1', situacao: 'APROVADO' as const,
  nota: 8, frequencia: 90,
};

function setup(options: {
  tentativas?: Array<{ disciplinaId: string; situacao: string; nota: number | null; disciplina: { creditos: number } }>;
  creditosConcluidos?: number;
  cr?: number;
  creditosTotais?: number;
} = {}) {
  const aluno = {
    id: 'aluno-1', cursoId: CURSO,
    curso: { creditosTotais: options.creditosTotais ?? 160 },
    tentativas: options.tentativas ?? [],
    creditosConcluidos: options.creditosConcluidos ?? 0,
    cr: options.cr ?? 0,
  };
  const tx = {
    tentativa: { create: vi.fn().mockResolvedValue({ id: 'tentativa-nova' }) },
    aluno: { update: vi.fn().mockResolvedValue({ id: 'aluno-1' }) },
  };
  type TransacaoMock = typeof tx;
  const prisma = {
    aluno: { findUnique: vi.fn().mockResolvedValue(aluno) },
    disciplina: { findUnique: vi.fn().mockResolvedValue({ id: DISC, cursoId: CURSO, creditos: 4 }) },
    $transaction: vi.fn(async (fn: (contexto: TransacaoMock) => Promise<unknown>) => fn(tx)),
  };
  const service = new AlunosService(prisma as unknown as PrismaService);
  return { service, prisma, tx };
}

describe('regressão: recálculo dos indicadores na transação de tentativa', () => {
  it('aprovação acrescenta os créditos da disciplina e atualiza CR na mesma transação', async () => {
    const { service, prisma, tx } = setup();
    await expect(service.registrarTentativa('aluno-1', dto)).resolves.toMatchObject({ id: 'tentativa-nova' });
    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(tx.tentativa.create).toHaveBeenCalledWith({ data: expect.objectContaining({ nota: 8, frequencia: 90 }) });
    expect(tx.aluno.update).toHaveBeenCalledWith({
      where: { id: 'aluno-1' },
      data: { creditosConcluidos: 4, cr: 8 },
    });
  });

  it('reaprovação da mesma disciplina não contabiliza créditos duas vezes', async () => {
    const { service, tx } = setup({
      tentativas: [{ disciplinaId: DISC, situacao: 'APROVADO', nota: 7, disciplina: { creditos: 4 } }],
      creditosConcluidos: 4, cr: 7,
    });
    await service.registrarTentativa('aluno-1', dto);
    expect(tx.aluno.update).toHaveBeenCalledWith({
      where: { id: 'aluno-1' }, data: { creditosConcluidos: 4, cr: 7.5 },
    });
  });

  it('tentativa CURSANDO não altera os indicadores', async () => {
    const { service, tx } = setup({ creditosConcluidos: 12, cr: 6 });
    await service.registrarTentativa('aluno-1', { ...dto, situacao: 'CURSANDO', nota: null });
    expect(tx.aluno.update).toHaveBeenCalledWith({
      where: { id: 'aluno-1' }, data: { creditosConcluidos: 12, cr: 6 },
    });
  });

  it('limita créditos ao total do curso', async () => {
    const { service, tx } = setup({ creditosConcluidos: 18, creditosTotais: 20 });
    await service.registrarTentativa('aluno-1', dto);
    expect(tx.aluno.update).toHaveBeenCalledWith({
      where: { id: 'aluno-1' }, data: expect.objectContaining({ creditosConcluidos: 20 }),
    });
  });

  it('falha na atualização do aluno rejeita a operação transacional', async () => {
    const { service, tx } = setup();
    const erro = new Error('Falha ao atualizar indicadores');
    tx.aluno.update.mockRejectedValue(erro);
    await expect(service.registrarTentativa('aluno-1', dto)).rejects.toBe(erro);
  });

  it('converte P2002 gerado dentro da transação em ConflictException', async () => {
    const { service, tx } = setup();
    tx.tentativa.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError(
      'Unique constraint', { code: 'P2002', clientVersion: '6.16.0' },
    ));
    await expect(service.registrarTentativa('aluno-1', dto)).rejects.toThrow(ConflictException);
  });
});
