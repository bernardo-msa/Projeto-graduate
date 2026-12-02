import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { triagem } from "../../common/triagem";
import type {
  CreateAlunoDto,
  CreateAtendimentoDto,
  CreateTentativaDto,
} from "../../common/validation";

const incluirHistorico = {
  curso: true,
  tentativas: { include: { disciplina: true } },
} as const;

const SITUACOES_COM_NOTA = new Set([
  "APROVADO",
  "REPROVADO_NOTA",
  "REPROVADO_FALTA",
]);

function mapearDadosAluno(
  dto: CreateAlunoDto,
): Prisma.AlunoUncheckedCreateInput {
  return {
    matricula: dto.matricula,
    nome: dto.nome,
    email: dto.email || null,
    cursoId: dto.cursoId,
    periodoIngresso: dto.periodoIngresso,
    modalidadeIngresso: dto.modalidadeIngresso,
    cr: dto.cr,
    creditosConcluidos: dto.creditosConcluidos,
  };
}

function somarCreditosAprovados(
  tentativas: {
    disciplinaId: string;
    situacao: string;
    disciplina: { creditos: number };
  }[],
): number {
  const creditosPorDisciplina = new Map<string, number>();
  for (const tentativa of tentativas) {
    if (tentativa.situacao === "APROVADO") {
      creditosPorDisciplina.set(
        tentativa.disciplinaId,
        tentativa.disciplina.creditos,
      );
    }
  }
  let total = 0;
  for (const creditos of creditosPorDisciplina.values()) {
    total += creditos;
  }
  return total;
}

@Injectable()
export class AlunosService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(busca?: string, cursoId?: string, situacao?: string) {
    const alunos = await this.prisma.aluno.findMany({
      where: {
        ...(cursoId ? { cursoId } : {}),
        ...(busca
          ? {
              OR: [
                { nome: { contains: busca, mode: "insensitive" as const } },
                {
                  matricula: { contains: busca, mode: "insensitive" as const },
                },
                { email: { contains: busca, mode: "insensitive" as const } },
              ],
            }
          : {}),
      },
      include: incluirHistorico,
      orderBy: { nome: "asc" },
    });
    const resultado = alunos.map((aluno) => ({
      ...aluno,
      triagem: triagem(aluno),
    }));
    return situacao
      ? resultado.filter((a) => a.triagem.situacao === situacao)
      : resultado;
  }

  async buscar(id: string) {
    const aluno = await this.prisma.aluno.findUnique({
      where: { id },
      include: {
        ...incluirHistorico,
        atendimentos: { orderBy: { criadoEm: "desc" } },
      },
    });
    if (!aluno) throw new NotFoundException("Aluno não encontrado");
    return { ...aluno, triagem: triagem(aluno) };
  }

  async criar(dto: CreateAlunoDto) {
    const curso = await this.prisma.curso.findUnique({
      where: { id: dto.cursoId },
    });
    if (!curso) throw new BadRequestException("Curso inexistente");
    if (dto.creditosConcluidos > curso.creditosTotais) {
      throw new BadRequestException(
        "Créditos concluídos ultrapassam os exigidos",
      );
    }
    try {
      return await this.prisma.aluno.create({
        data: mapearDadosAluno(dto),
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException("Matrícula já cadastrada");
      }
      throw error;
    }
  }

  async registrarTentativa(alunoId: string, dto: CreateTentativaDto) {
    const aluno = await this.prisma.aluno.findUnique({
      where: { id: alunoId },
      include: incluirHistorico,
    });
    if (!aluno) throw new NotFoundException("Aluno não encontrado");

    const disciplina = await this.prisma.disciplina.findUnique({
      where: { id: dto.disciplinaId },
    });
    if (disciplina?.cursoId !== aluno.cursoId) {
      throw new BadRequestException(
        "Disciplina não pertence ao curso do aluno",
      );
    }
    if (
      dto.situacao !== "CURSANDO" &&
      dto.situacao !== "TRANCADO" &&
      dto.nota == null
    ) {
      throw new BadRequestException(
        "Informe a nota para disciplinas concluídas",
      );
    }

    const creditosAprovadosAntes = somarCreditosAprovados(aluno.tentativas);
    const creditosPreviosExternos = Math.max(
      0,
      aluno.creditosConcluidos - creditosAprovadosAntes,
    );

    const tentativasAtualizadas = [
      ...aluno.tentativas,
      {
        disciplinaId: dto.disciplinaId,
        situacao: dto.situacao,
        disciplina: { creditos: disciplina.creditos },
      },
    ];

    const novosCreditosConcluidos = Math.min(
      aluno.curso.creditosTotais,
      creditosPreviosExternos + somarCreditosAprovados(tentativasAtualizadas),
    );

    let novoCr = aluno.cr;
    if (SITUACOES_COM_NOTA.has(dto.situacao) && dto.nota != null) {
      const creditosAvaliadosAntes = aluno.tentativas
        .filter((t) => SITUACOES_COM_NOTA.has(t.situacao) && t.nota != null)
        .reduce((acc, t) => acc + t.disciplina.creditos, 0);

      const pesoAnterior = Math.max(
        aluno.creditosConcluidos,
        creditosAvaliadosAntes,
      );

      novoCr =
        pesoAnterior === 0
          ? dto.nota
          : (aluno.cr * pesoAnterior + dto.nota * disciplina.creditos) /
            (pesoAnterior + disciplina.creditos);

      novoCr = Math.round(novoCr * 100) / 100;
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const tentativaCriada = await tx.tentativa.create({
          data: {
            alunoId,
            disciplinaId: dto.disciplinaId,
            periodo: dto.periodo,
            nota: dto.nota ?? null,
            frequencia: dto.frequencia ?? null,
            situacao: dto.situacao,
          },
        });

        await tx.aluno.update({
          where: { id: alunoId },
          data: {
            creditosConcluidos: novosCreditosConcluidos,
            cr: novoCr,
          },
        });

        return tentativaCriada;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "Já existe registro dessa disciplina nesse período",
        );
      }
      throw error;
    }
  }

  async registrarAtendimento(
    alunoId: string,
    dto: CreateAtendimentoDto,
    actor: string,
  ) {
    const aluno = await this.prisma.aluno.findUnique({
      where: { id: alunoId },
      select: { id: true },
    });
    if (!aluno) throw new NotFoundException("Aluno não encontrado");
    return this.prisma.atendimento.create({
      data: {
        alunoId,
        tipo: dto.tipo,
        descricao: dto.descricao,
        registradoPor: actor,
      },
    });
  }

  async importar(dtos: CreateAlunoDto[]) {
    const vistos = new Set<string>();
    const cursos = await this.prisma.curso.findMany();
    const porId = new Map(cursos.map((c) => [c.id, c]));

    for (const dto of dtos) {
      const curso = porId.get(dto.cursoId);
      if (!curso) {
        throw new BadRequestException(
          `Curso inválido para matrícula ${dto.matricula}`,
        );
      }
      if (dto.creditosConcluidos > curso.creditosTotais) {
        throw new BadRequestException(
          `Créditos inválidos para matrícula ${dto.matricula}`,
        );
      }
      if (vistos.has(dto.matricula)) {
        throw new BadRequestException(
          `Matrícula repetida na planilha: ${dto.matricula}`,
        );
      }
      vistos.add(dto.matricula);
    }

    const existentes = await this.prisma.aluno.findMany({
      where: { matricula: { in: [...vistos] } },
      select: { matricula: true },
    });

    if (existentes.length > 0) {
      const lista = existentes.map((a) => a.matricula).join(', ');
      throw new ConflictException(
        `Matrículas já cadastradas no sistema: ${lista}. Nenhum registro foi importado.`,
      );
    }

    try {
      await this.prisma.$transaction(
        dtos.map((dto) =>
          this.prisma.aluno.create({
            data: mapearDadosAluno(dto),
          }),
        ),
      );

      return { importados: dtos.length };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Arquivo contém matrícula já cadastrada; nada foi importado',
        );
      }
      throw error;
    }
  }
}
