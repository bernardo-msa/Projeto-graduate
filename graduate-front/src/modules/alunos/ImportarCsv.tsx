import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useApi } from '../../services/api';
import { alunosService } from './alunos.service';
import type { Curso, NovoAluno } from './alunos.types';

type CampoPlanilha =
  | 'matricula'
  | 'nome'
  | 'email'
  | 'cursoCodigo'
  | 'periodoIngresso'
  | 'modalidadeIngresso'
  | 'cr'
  | 'creditosConcluidos';

interface LinhaPreview {
  numeroLinha: number;
  matricula: string;
  nome: string;
  cursoCodigo: string;
  periodoIngresso: string;
  crTexto: string;
  creditosTexto: string;
  dados?: NovoAluno;
  erros: string[];
}

const COLUNAS_MODELO: CampoPlanilha[] = [
  'matricula',
  'nome',
  'email',
  'cursoCodigo',
  'periodoIngresso',
  'modalidadeIngresso',
  'cr',
  'creditosConcluidos',
];

const ALIAS_CABECALHO: Record<string, CampoPlanilha> = {
  matricula: 'matricula',
  ra: 'matricula',
  nome: 'nome',
  aluno: 'nome',
  nomecompleto: 'nome',
  email: 'email',
  correio: 'email',
  cursocodigo: 'cursoCodigo',
  codigocurso: 'cursoCodigo',
  curso: 'cursoCodigo',
  periodoingresso: 'periodoIngresso',
  periodo: 'periodoIngresso',
  ingresso: 'periodoIngresso',
  semestreingresso: 'periodoIngresso',
  modalidadeingresso: 'modalidadeIngresso',
  modalidade: 'modalidadeIngresso',
  cota: 'modalidadeIngresso',
  cr: 'cr',
  coeficiente: 'cr',
  media: 'cr',
  creditosconcluidos: 'creditosConcluidos',
  creditos: 'creditosConcluidos',
  cargahoraria: 'creditosConcluidos',
};

function normalizarChave(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function detectarSeparador(primeiraLinha: string): string {
  const candidatos = [';', ',', '\t'];
  let melhor = ';';
  let maiorContagem = -1;

  for (const sep of candidatos) {
    const contagem = primeiraLinha.split(sep).length - 1;
    if (contagem > maiorContagem) {
      maiorContagem = contagem;
      melhor = sep;
    }
  }

  return melhor;
}

function dividirLinhaCsv(linha: string, separador: string): string[] {
  const resultado: string[] = [];
  let atual = '';
  let emAspas = false;

  for (let i = 0; i < linha.length; i++) {
    const char = linha[i];
    const proximo = linha[i + 1];

    if (char === '"') {
      if (emAspas && proximo === '"') {
        atual += '"';
        i++;
      } else {
        emAspas = !emAspas;
      }
      continue;
    }

    if (char === separador && !emAspas) {
      resultado.push(atual.trim());
      atual = '';
      continue;
    }

    atual += char;
  }

  resultado.push(atual.trim());
  return resultado;
}

function validarEmail(email: string): boolean {
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function interpretarPlanilha(texto: string, cursos: Curso[]): LinhaPreview[] {
  const linhas = texto
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (linhas.length < 2) {
    throw new Error('A planilha precisa ter um cabeçalho e pelo menos 1 linha de aluno.');
  }

  if (linhas.length > 101) {
    throw new Error('Limite máximo de 100 alunos por importação.');
  }

  const separador = detectarSeparador(linhas[0]);
  const cabecalhoBruto = dividirLinhaCsv(linhas[0], separador);
  const mapaIndices = new Map<CampoPlanilha, number>();

  cabecalhoBruto.forEach((coluna, idx) => {
    const campo = ALIAS_CABECALHO[normalizarChave(coluna)];
    if (campo && !mapaIndices.has(campo)) {
      mapaIndices.set(campo, idx);
    }
  });

  const obrigatorias: CampoPlanilha[] = [
    'matricula',
    'nome',
    'cursoCodigo',
    'periodoIngresso',
  ];
  const faltantes = obrigatorias.filter((campo) => !mapaIndices.has(campo));

  if (faltantes.length > 0) {
    throw new Error(
      `Colunas obrigatórias ausentes no cabeçalho: ${faltantes.join(', ')}.`,
    );
  }

  const cursosPorCodigo = new Map(
    cursos.map((c) => [c.codigo.trim().toUpperCase(), c]),
  );
  const matriculasVistas = new Set<string>();

  return linhas.slice(1).map((linha, idx) => {
    const numeroLinha = idx + 2;
    const valores = dividirLinhaCsv(linha, separador);
    const ler = (campo: CampoPlanilha): string => {
      const pos = mapaIndices.get(campo);
      return pos == null ? '' : (valores[pos] ?? '').trim();
    };

    const matricula = ler('matricula');
    const nome = ler('nome');
    const email = ler('email');
    const cursoCodigo = ler('cursoCodigo').toUpperCase();
    const periodoIngresso = ler('periodoIngresso');
    const modalidadeIngresso = ler('modalidadeIngresso') || 'Não informada';
    const crTexto = ler('cr');
    const creditosTexto = ler('creditosConcluidos');

    const erros: string[] = [];

    if (matricula.length < 4 || matricula.length > 30) {
      erros.push('Matrícula deve ter entre 4 e 30 caracteres');
    } else if (matriculasVistas.has(matricula.toUpperCase())) {
      erros.push('Matrícula duplicada na planilha');
    } else {
      matriculasVistas.add(matricula.toUpperCase());
    }

    if (nome.length < 3) {
      erros.push('Nome inválido (mínimo 3 caracteres)');
    }

    if (!validarEmail(email)) {
      erros.push('E-mail inválido');
    }

    const curso = cursosPorCodigo.get(cursoCodigo);
    if (!curso) {
      erros.push(`Curso '${cursoCodigo || '(vazio)'}' não encontrado`);
    }

    if (!/^\d{4}\.[12]$/.test(periodoIngresso)) {
      erros.push('Período deve seguir o formato AAAA.1 ou AAAA.2');
    }

    const cr = crTexto === '' ? 0 : Number(crTexto.replace(',', '.'));
    if (!Number.isFinite(cr) || cr < 0 || cr > 10) {
      erros.push('CR deve estar entre 0 e 10');
    }

    const creditosConcluidos =
      creditosTexto === '' ? 0 : Number(creditosTexto);
    const limiteCurso = (curso as Curso & { creditosTotais?: number })
      ?.creditosTotais;

    if (!Number.isInteger(creditosConcluidos) || creditosConcluidos < 0) {
      erros.push('Créditos concluídos devem ser um número inteiro >= 0');
    } else if (
      typeof limiteCurso === 'number' &&
      creditosConcluidos > limiteCurso
    ) {
      erros.push(`Créditos excedem o total do curso (${limiteCurso})`);
    }

    const dados: NovoAluno | undefined =
      erros.length === 0 && curso
        ? {
            matricula,
            nome,
            email,
            cursoId: curso.id,
            periodoIngresso,
            modalidadeIngresso,
            cr: Math.round(cr * 100) / 100,
            creditosConcluidos,
          }
        : undefined;

    return {
      numeroLinha,
      matricula,
      nome,
      cursoCodigo,
      periodoIngresso,
      crTexto: crTexto || '0',
      creditosTexto: creditosTexto || '0',
      dados,
      erros,
    };
  });
}

function baixarModeloCsv(cursos: Curso[]) {
  const primeiroCurso = cursos[0]?.codigo ?? 'CC';
  const segundoCurso = cursos[1]?.codigo ?? primeiroCurso;
  const conteudo = [
    COLUNAS_MODELO.join(';'),
    `20260001;Ana Clara Silva;ana.silva@example.invalid;${primeiroCurso};2025.1;Ampla concorrência;7,8;40`,
    `20260002;Bruno Souza;;${segundoCurso};2025.2;Não informada;6,4;20`,
  ].join('\r\n');

  const blob = new Blob([`\uFEFF${conteudo}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'modelo-importacao-alunos.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function ImportarCsv({
  cursos,
  onClose,
  onSaved,
}: {
  cursos: Curso[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const api = useApi();
  const [nomeArquivo, setNomeArquivo] = useState('');
  const [linhas, setLinhas] = useState<LinhaPreview[]>([]);
  const [erroArquivo, setErroArquivo] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [saving, setSaving] = useState(false);

  const linhasValidas = linhas.filter((l) => l.dados != null);
  const linhasInvalidas = linhas.filter((l) => l.erros.length > 0);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setErroArquivo('');
    setSucesso('');
    setLinhas([]);

    const selecionado = event.target.files?.[0];
    if (!selecionado) {
      setNomeArquivo('');
      return;
    }

    setNomeArquivo(selecionado.name);

    try {
      const texto = await selecionado.text();
      const resultado = interpretarPlanilha(texto, cursos);
      setLinhas(resultado);
    } catch (e) {
      setErroArquivo(
        e instanceof Error ? e.message : 'Não foi possível ler a planilha.',
      );
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setErroArquivo('');
    setSucesso('');

    const payload = linhasValidas
      .map((l) => l.dados)
      .filter((d): d is NovoAluno => d != null);

    if (payload.length === 0) {
      setErroArquivo('Nenhuma linha válida disponível para importação.');
      return;
    }

    setSaving(true);
    try {
      const { importados } = await alunosService.importar(api, payload);
      setSucesso(`${importados} aluno(s) importado(s) com sucesso.`);
      setTimeout(() => {
        onSaved();
      }, 700);
    } catch (e) {
      setErroArquivo(
        e instanceof Error ? e.message : 'Falha ao importar os registros.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="overlay" onMouseDown={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Importação de Planilha"
        style={{ maxWidth: '860px', width: '95%' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="dialog-head">
          <h2>Importar alunos via planilha</h2>
          <button type="button" className="btn small" onClick={onClose}>
            Fechar
          </button>
        </div>

        <p className="muted">
          Importação de dados cadastrais via arquivo <strong>.csv</strong>{' '}
          (separado por <code>;</code> ou <code>,</code>). Colunas obrigatórias:{' '}
          <code>matricula</code>, <code>nome</code>, <code>cursoCodigo</code> e{' '}
          <code>periodoIngresso</code>.
        </p>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            marginBottom: '12px',
          }}
        >
          <span className="muted">
            Cursos disponíveis:{' '}
            <strong>
              {cursos.map((c) => `${c.codigo} (${c.nome})`).join(' • ') ||
                'nenhum'}
            </strong>
          </span>
          <button
            type="button"
            className="btn small"
            onClick={() => baixarModeloCsv(cursos)}
          >
            Baixar planilha modelo (.csv)
          </button>
        </div>

        <form onSubmit={(e) => void submit(e)}>
          <label>
            Selecionar arquivo (.csv)
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleFileChange(e)}
            />
          </label>

          {nomeArquivo && linhas.length > 0 && (
            <div style={{ marginTop: '14px' }}>
              <div
                style={{
                  display: 'flex',
                  gap: '12px',
                  flexWrap: 'wrap',
                  marginBottom: '10px',
                  fontSize: '0.9rem',
                }}
              >
                <span>
                  Arquivo: <strong>{nomeArquivo}</strong>
                </span>
                <span>
                  Total: <strong>{linhas.length}</strong>
                </span>
                <span style={{ color: '#15803d' }}>
                  Válidas: <strong>{linhasValidas.length}</strong>
                </span>
                {linhasInvalidas.length > 0 && (
                  <span style={{ color: '#b91c1c' }}>
                    Com erro: <strong>{linhasInvalidas.length}</strong>
                  </span>
                )}
              </div>

              <div
                style={{
                  maxHeight: '260px',
                  overflowY: 'auto',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                }}
              >
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '0.85rem',
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        background: '#f8fafc',
                        textAlign: 'left',
                        borderBottom: '1px solid #e2e8f0',
                      }}
                    >
                      <th style={{ padding: '8px' }}>Linha</th>
                      <th style={{ padding: '8px' }}>Matrícula</th>
                      <th style={{ padding: '8px' }}>Nome</th>
                      <th style={{ padding: '8px' }}>Curso</th>
                      <th style={{ padding: '8px' }}>Ingresso</th>
                      <th style={{ padding: '8px' }}>CR / Créd.</th>
                      <th style={{ padding: '8px' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {linhas.map((linha) => {
                      const invalida = linha.erros.length > 0;
                      return (
                        <tr
                          key={linha.numeroLinha}
                          style={{
                            borderBottom: '1px solid #f1f5f9',
                            background: invalida ? '#fef2f2' : 'transparent',
                          }}
                        >
                          <td style={{ padding: '8px' }}>{linha.numeroLinha}</td>
                          <td style={{ padding: '8px' }}>
                            {linha.matricula || '—'}
                          </td>
                          <td style={{ padding: '8px' }}>{linha.nome || '—'}</td>
                          <td style={{ padding: '8px' }}>
                            {linha.cursoCodigo || '—'}
                          </td>
                          <td style={{ padding: '8px' }}>
                            {linha.periodoIngresso || '—'}
                          </td>
                          <td style={{ padding: '8px' }}>
                            {linha.crTexto} / {linha.creditosTexto}
                          </td>
                          <td
                            style={{
                              padding: '8px',
                              color: invalida ? '#b91c1c' : '#15803d',
                              fontWeight: 500,
                            }}
                          >
                            {invalida ? linha.erros.join('; ') : 'Pronto'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {erroArquivo && (
            <div className="error" style={{ marginTop: '12px' }}>
              {erroArquivo}
            </div>
          )}

          {sucesso && (
            <div
              style={{
                marginTop: '12px',
                padding: '10px 12px',
                borderRadius: '8px',
                background: '#f0fdf4',
                color: '#15803d',
                border: '1px solid #bbf7d0',
              }}
            >
              {sucesso}
            </div>
          )}

          <div className="button-row end" style={{ marginTop: '16px' }}>
            <button
              type="submit"
              className="btn primary"
              disabled={saving || linhasValidas.length === 0}
            >
              {saving
                ? 'Importando…'
                : `Importar ${linhasValidas.length} registro(s) válido(s)`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}