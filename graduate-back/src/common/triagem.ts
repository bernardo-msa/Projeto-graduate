import type { Prisma } from '@prisma/client';

export type AlunoCompleto = Prisma.AlunoGetPayload<{
  include: {
    curso: true;
    tentativas: {
      include: { disciplina: true };
    };
  };
}>;

type TentativaAluno = AlunoCompleto['tentativas'][number];

interface ReprovacaoPorDisciplina {
  disciplinaId: string;
  codigo: string;
  nome: string;
  obrigatoria: boolean;
  superada: boolean;
  quantidadeReprovacoes: number;
  tentativas: {
    periodo: string;
    situacao: string;
  }[];
}

function obterDisciplinasAprovadas(tentativas: TentativaAluno[]): Set<string> {
  return new Set(
    tentativas
      .filter((tentativa) => tentativa.situacao === 'APROVADO')
      .map((tentativa) => tentativa.disciplinaId),
  );
}

function obterReprovacoes(tentativas: TentativaAluno[]): TentativaAluno[] {
  return tentativas.filter(
    (tentativa) =>
      tentativa.situacao === 'REPROVADO_NOTA' ||
      tentativa.situacao === 'REPROVADO_FALTA',
  );
}

function agruparReprovacoes(
  reprovadas: TentativaAluno[],
  disciplinasAprovadas: Set<string>,
): ReprovacaoPorDisciplina[] {
  const reprovacoesPorDisciplina = new Map<string, ReprovacaoPorDisciplina>();

  for (const tentativa of reprovadas) {
    const disciplina = tentativa.disciplina;
    const id = tentativa.disciplinaId;

    if (!reprovacoesPorDisciplina.has(id)) {
      reprovacoesPorDisciplina.set(id, {
        disciplinaId: id,
        codigo: disciplina.codigo,
        nome: disciplina.nome,
        obrigatoria: disciplina.obrigatoria,
        superada: disciplinasAprovadas.has(id),
        quantidadeReprovacoes: 0,
        tentativas: [],
      });
    }

    const registro = reprovacoesPorDisciplina.get(id)!;
    registro.quantidadeReprovacoes++;
    registro.tentativas.push({
      periodo: tentativa.periodo,
      situacao: tentativa.situacao,
    });
  }

  return [...reprovacoesPorDisciplina.values()];
}

function possuiRepetenciaObrigatoria(
  reprovacoes: ReprovacaoPorDisciplina[],
): boolean {
  return reprovacoes.some(
    (disciplina) =>
      disciplina.obrigatoria &&
      !disciplina.superada &&
      disciplina.quantidadeReprovacoes >= 2,
  );
}

function classificarSituacao(
  repetencia: boolean,
  totalReprovacoes: number,
): 'REGULAR' | 'ATENCAO' | 'POSSIVEL_EP' {
  if (repetencia) {
    return 'POSSIVEL_EP';
  }

  if (totalReprovacoes > 0) {
    return 'ATENCAO';
  }

  return 'REGULAR';
}

function calcularCreditosPendentes(
  creditosTotais: number,
  creditosConcluidos: number,
): number {
  return Math.max(0, creditosTotais - creditosConcluidos);
}

function calcularPercentualConcluido(
  creditosTotais: number,
  creditosConcluidos: number,
): number {
  if (creditosTotais <= 0) {
    return 0;
  }

  return Math.round((creditosConcluidos / creditosTotais) * 1000) / 10;
}

export function triagem(aluno: AlunoCompleto) {
  const disciplinasAprovadas = obterDisciplinasAprovadas(aluno.tentativas);
  const reprovadas = obterReprovacoes(aluno.tentativas);
  const detalhesReprovacoes = agruparReprovacoes(
    reprovadas,
    disciplinasAprovadas,
  );
  const repetencia = possuiRepetenciaObrigatoria(detalhesReprovacoes);
  const situacao = classificarSituacao(repetencia, reprovadas.length);

  const creditosPendentes = calcularCreditosPendentes(
    aluno.curso.creditosTotais,
    aluno.creditosConcluidos,
  );

  const percentualConcluido = calcularPercentualConcluido(
    aluno.curso.creditosTotais,
    aluno.creditosConcluidos,
  );

  return {
    situacao,
    totalReprovacoes: reprovadas.length,
    creditosPendentes,
    reprovacoesPorDisciplina: detalhesReprovacoes,
    percentualConcluido,
    evidencias: {
      duasReprovacoesMesmaDisciplina: repetencia,
      todasReprovadasUltimoSemestre: null,
      crBaixoDoisSemestres: null,
      prazoIntegralizacao: null,
    },
    aviso:
      'Indicadores preliminares; conferir histórico integral e regulamento vigente com o NEAP.',
  };
}