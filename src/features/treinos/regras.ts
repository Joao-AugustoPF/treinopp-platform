import type { Api } from '../../lib/treinopp';

export function cargaEmGramas(valor: string): number {
  const texto = valor.trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,3})?$/.test(texto)) throw new Error('Informe uma carga válida em kg.');
  const [parteInteira, fracao = ''] = texto.split('.');
  const gramas = Number(parteInteira) * 1000 + Number(fracao.padEnd(3, '0'));
  if (!Number.isSafeInteger(gramas) || gramas > 2000000)
    throw new Error('A carga deve ser de até 2.000 kg.');
  return gramas;
}

export function cargaEmKg(gramas: number): string {
  if (!Number.isSafeInteger(gramas) || gramas < 0 || gramas > 2000000)
    throw new Error('Carga inválida.');
  return (
    String(Math.floor(gramas / 1000)) +
    (gramas % 1000
      ? '.' +
        String(gramas % 1000)
          .padStart(3, '0')
          .replace(/0+$/, '')
      : '')
  );
}

export function consultaExercicios(
  page: number,
  pageSize: number,
  busca: string,
  dificuldade = ''
) {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (busca.trim()) params.set('q', busca.trim());
  if (dificuldade) {
    if (!['Iniciante', 'Intermediário', 'Avançado'].includes(dificuldade))
      throw new Error('Dificuldade inválida.');
    params.set('dificuldade', dificuldade);
  }
  return params.toString();
}

export function consultaAlunosTreino(
  page: number,
  pageSize: number,
  busca: string,
  apenasAtivos: boolean,
  papel: string | undefined,
  treinadorId: number | undefined
): string | null {
  if (papel !== 'OWNER' && papel !== 'TRAINER') return null;
  if (papel === 'TRAINER' && (!Number.isSafeInteger(treinadorId) || Number(treinadorId) <= 0))
    return null;
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (busca.trim()) params.set('q', busca.trim());
  if (apenasAtivos) params.set('status', 'ativo');
  if (papel === 'TRAINER' && treinadorId) params.set('treinadorId', String(treinadorId));
  return params.toString();
}

export type ItemFormulario = {
  movekit?: Api['Exercicio']['movekit'];
  exercicioId: number;
  nome: string;
  series: string;
  repeticoes: string;
  carga: string;
  descanso: string;
  orientacoes: string;
  equipamento: string;
};

export type FormularioPrescricao = {
  nome: string;
  tipo: string;
  frequencia: string;
  orientacoes: string;
  exercicios: ItemFormulario[];
};

type OrigemPrescricao = {
  nome: string;
  tipo?: string;
  frequenciaSemanal?: number;
  orientacoes?: string;
  exercicios: Api['ExercicioTreino'][];
};

export function formularioPrescricao(origem?: OrigemPrescricao): FormularioPrescricao {
  return {
    nome: origem?.nome ?? '',
    tipo: origem?.tipo ?? '',
    frequencia: String(origem?.frequenciaSemanal ?? 0),
    orientacoes: origem?.orientacoes ?? '',
    exercicios: (origem?.exercicios ?? []).map((e) => ({
      exercicioId: e.exercicioId,
      nome: e.nome,
      ...(e.movekit && { movekit: e.movekit }),
      series: String(e.series),
      repeticoes: String(e.repeticoes),
      carga: cargaEmKg(e.pesoGramas),
      descanso: String(e.descansoSegundos ?? 0),
      orientacoes: e.orientacoes ?? '',
      equipamento: e.equipamentoId ? String(e.equipamentoId) : '',
    })),
  };
}

function inteiro(texto: string, minimo: number, maximo: number, campo: string) {
  if (!/^\d+$/.test(texto.trim())) throw new Error(campo + ' inválido.');
  const valor = Number(texto);
  if (!Number.isSafeInteger(valor) || valor < minimo || valor > maximo)
    throw new Error(campo + ' fora do intervalo permitido.');
  return valor;
}

export function dataTreino(valor: string, fuso: string | undefined) {
  if (!fuso || Number.isNaN(Date.parse(valor))) return valor;
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: fuso,
    }).format(new Date(valor));
  } catch {
    return valor;
  }
}

export function frequenciaSemanal(dias: number) {
  return dias ? dias + '× por semana' : 'Frequência livre';
}

export function incluirExercicios(atuais: ItemFormulario[], selecao: Api['Exercicio'][]) {
  const itens = [...atuais];
  const ids = new Set(atuais.map((e) => e.exercicioId));
  for (const e of selecao) {
    if (ids.has(e.id)) continue;
    ids.add(e.id);
    itens.push({
      exercicioId: e.id,
      nome: e.nome,
      movekit: e.movekit,
      series: '3',
      repeticoes: '10',
      carga: '0',
      descanso: '60',
      orientacoes: '',
      equipamento: '',
    });
  }
  return itens;
}

export function moverExercicio(itens: ItemFormulario[], de: number, direcao: -1 | 1) {
  const para = de + direcao;
  if (!itens[de] || !itens[para]) return itens;
  const ordem = [...itens];
  [ordem[de], ordem[para]] = [ordem[para], ordem[de]];
  return ordem;
}

export class ErroExercicio extends Error {
  exercicioId: number;
  constructor(item: ItemFormulario, mensagem: string) {
    super(item.nome + ' · ' + mensagem);
    this.exercicioId = item.exercicioId;
  }
}

export function prescricaoApi(form: FormularioPrescricao): Api['ModeloTreino'] {
  if (!form.nome.trim() || form.nome.trim().length > 160)
    throw new Error('Informe um nome de até 160 caracteres.');
  if (form.tipo.trim().length > 80) throw new Error('O tipo deve ter até 80 caracteres.');
  if (form.orientacoes.trim().length > 4000)
    throw new Error('Use até 4.000 caracteres nas orientações.');
  if (!form.exercicios.length || form.exercicios.length > 100)
    throw new Error('Adicione de 1 a 100 exercícios.');
  const vistos = new Set<number>();
  const exercicios = form.exercicios.map((e) => {
    if (!Number.isSafeInteger(e.exercicioId) || e.exercicioId <= 0 || vistos.has(e.exercicioId))
      throw new Error('Cada exercício deve aparecer uma única vez.');
    vistos.add(e.exercicioId);
    try {
      if (e.orientacoes.trim().length > 4000) throw new Error('Orientações muito longas.');
      return {
        exercicioId: e.exercicioId,
        series: inteiro(e.series, 1, 100, 'Número de séries'),
        repeticoes: inteiro(e.repeticoes, 1, 1000, 'Repetições'),
        pesoGramas: cargaEmGramas(e.carga),
        descansoSegundos: inteiro(e.descanso, 0, 3600, 'Descanso'),
        orientacoes: e.orientacoes.trim(),
        ...(e.equipamento
          ? { equipamentoId: inteiro(e.equipamento, 1, Number.MAX_SAFE_INTEGER, 'Equipamento') }
          : {}),
      };
    } catch (erro) {
      if (erro instanceof Error) throw new ErroExercicio(e, erro.message);
      throw erro;
    }
  });
  return {
    nome: form.nome.trim(),
    tipo: form.tipo.trim(),
    frequenciaSemanal: inteiro(form.frequencia, 0, 7, 'Frequência semanal'),
    orientacoes: form.orientacoes.trim(),
    exercicios,
  };
}

export function podeAtribuir(
  papel: string | undefined,
  treinadorId: number | undefined,
  aluno: { status: string; treinadorId?: number }
) {
  return (
    aluno.status === 'ativo' &&
    (papel === 'OWNER' ||
      (papel === 'TRAINER' && !!treinadorId && aluno.treinadorId === treinadorId))
  );
}

type SerieFeita = { exercicioId: number; serie: number };

export function podeEditarExercicio(exercicioId: number, series: number, feitas: SerieFeita[]) {
  return !feitas.some((s) => s.exercicioId === exercicioId && s.serie > series);
}

export function podeConcluir(
  exercicios: { exercicioId: number; series: number }[],
  feitas: SerieFeita[]
) {
  return (
    exercicios.length > 0 &&
    exercicios.every((e) =>
      Array.from({ length: e.series }, (_, i) => i + 1).every((serie) =>
        feitas.some((s) => s.exercicioId === e.exercicioId && s.serie === serie)
      )
    )
  );
}
