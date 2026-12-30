import type { Api } from '../../lib/treinopp';
import type { FormularioPrescricao } from './regras';

export function converterSugestao(modelo: Api['SugestaoTreinoIA']['modelo']): FormularioPrescricao {
  return {
    nome: modelo.nome,
    tipo: modelo.tipo,
    frequencia: String(modelo.frequenciaSemanal),
    orientacoes: modelo.orientacoes,
    exercicios: modelo.exercicios.map((e) => ({
      exercicioId: e.exercicioId,
      nome: e.nome,
      series: String(e.series),
      repeticoes: String(e.repeticoes),
      carga: '0',
      descanso: String(e.descansoSegundos),
      orientacoes: e.orientacoes,
      equipamento: '',
    })),
  };
}

export function entradaSugestao(
  dados: Api['EntradaSugestaoTreinoIA']
): Api['EntradaSugestaoTreinoIA'] {
  if (
    !Number.isInteger(dados.frequenciaSemanal) ||
    dados.frequenciaSemanal < 1 ||
    dados.frequenciaSemanal > 7
  )
    throw new Error('Informe uma frequência de 1 a 7 dias.');
  if (
    dados.exercicioIds &&
    (!dados.exercicioIds.length ||
      dados.exercicioIds.length > 100 ||
      new Set(dados.exercicioIds).size !== dados.exercicioIds.length ||
      dados.exercicioIds.some((id) => !Number.isSafeInteger(id) || id < 1))
  )
    throw new Error('Selecione de 1 a 100 exercícios diferentes.');
  if (dados.alunoId !== undefined && (!Number.isSafeInteger(dados.alunoId) || dados.alunoId < 1))
    throw new Error('Aluno inválido.');
  return {
    objetivo: dados.objetivo,
    frequenciaSemanal: dados.frequenciaSemanal,
    nivel: dados.nivel,
    orientacoes: dados.orientacoes,
    exercicioIds: dados.exercicioIds,
    alunoId: dados.alunoId,
  };
}
export function aceitaExercicioSugestao(exercicio: Pick<Api['Exercicio'], 'movekit'>) {
  return Boolean(exercicio.movekit);
}

export function podeGerarSugestao(emRevisao: boolean, ocupado: boolean) {
  return !emRevisao && !ocupado;
}
