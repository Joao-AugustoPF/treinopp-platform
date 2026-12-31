import type { Api } from '../../lib/treinopp';

export type Aula = Api['Aula'];
export type AulaGrade = Aula & { Id: number };
export type FormAula = {
  nome: string;
  tipo: Api['Aula']['tipo'];
  status: 'scheduled' | 'confirmed';
  treinadorId: number;
  inicio: string;
  fim: string;
  capacidade: number;
  local: string;
};

export const tiposAula = [
  { value: 'yoga', label: 'Yoga' },
  { value: 'funcional', label: 'Funcional' },
  { value: 'outro', label: 'Outro' },
] as const;

export const estadosAula = [
  { value: 'scheduled', label: 'Agendada' },
  { value: 'confirmed', label: 'Confirmada' },
  { value: 'in_progress', label: 'Em andamento' },
  { value: 'completed', label: 'Concluída' },
  { value: 'cancelled', label: 'Cancelada' },
] as const;

export const filtrosIniciaisAula = { tipoAula: '', status: '', treinadorId: null as number | null };

export function formatarHorarioAula(local: string) {
  return (
    local.slice(8, 10) + '/' + local.slice(5, 7) + '/' + local.slice(0, 4) + ' ' + local.slice(11)
  );
}

export function nomeOpcaoAula(pessoa: { id: number; nome: string }) {
  return pessoa.nome + ' · #' + pessoa.id;
}

// O servidor calcula os estados temporais e informa a ocupação.
export function podeEditarAula(aula: Aula, papel: string, agora = Date.now()) {
  return (
    (papel === 'OWNER' || papel === 'SUPPORT') &&
    (aula.status === 'scheduled' || aula.status === 'confirmed') &&
    Date.parse(aula.inicio) > agora
  );
}

export function vagasDaAula(aula: Pick<Aula, 'status' | 'vagas'>) {
  return aula.status === 'cancelled' ? 0 : Math.max(0, aula.vagas);
}

export function somarDias(data: string, dias: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error('Data inválida.');
  const instante = new Date(data + 'T00:00:00Z');
  if (!Number.isFinite(instante.getTime()) || instante.toISOString().slice(0, 10) !== data)
    throw new Error('Data inválida.');
  instante.setUTCDate(instante.getUTCDate() + dias);
  return instante.toISOString().slice(0, 10);
}

export function periodoAulas(
  primeiro: string,
  ultimo: string,
  fuso: string,
  converter: (local: string, fuso: string) => string
) {
  const limite = somarDias(ultimo, 1);
  if (ultimo < primeiro || limite > somarDias(primeiro, 31))
    throw new Error('Selecione um período de até 31 dias.');
  return {
    inicio: converter(primeiro + 'T00:00', fuso),
    fim: converter(limite + 'T00:00', fuso),
  };
}

export function consultaAulas(
  page: number,
  pageSize: number,
  inicio: string,
  fim: string,
  q = '',
  tipo = '',
  status = '',
  treinadorId: number | null = null
) {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    inicio,
    fim,
  });
  if (q.trim()) query.set('q', q.trim());
  if (tipo) query.set('tipo', tipo);
  if (status) query.set('status', status);
  if (treinadorId !== null && Number.isSafeInteger(treinadorId) && treinadorId > 0)
    query.set('treinadorId', String(treinadorId));
  return query.toString();
}

export function errosCadastroAula(form: FormAula) {
  return {
    nome: form.nome.trim() ? undefined : 'Informe o nome da aula.',
    local: form.local.trim() ? undefined : 'Selecione ou digite o local da aula.',
    capacidade:
      Number.isSafeInteger(form.capacidade) && form.capacidade > 0
        ? undefined
        : 'Informe um número inteiro de vagas maior que zero.',
  };
}

export function payloadAula(
  form: FormAula,
  fuso: string,
  converter: (local: string, fuso: string) => string
): Api['NovaAula'] {
  const inicio = converter(form.inicio, fuso);
  const fim = converter(form.fim, fuso);
  const erros = errosCadastroAula(form);
  const erro = erros.nome || erros.local || erros.capacidade;
  if (erro) throw new Error(erro);
  if (
    !Number.isSafeInteger(form.treinadorId) ||
    form.treinadorId <= 0 ||
    Date.parse(fim) <= Date.parse(inicio)
  )
    throw new Error('Confira os dados e o intervalo da aula.');
  return {
    nome: form.nome.trim(),
    tipo: form.tipo,
    status: form.status,
    treinadorId: form.treinadorId,
    inicio,
    fim,
    capacidade: form.capacidade,
    local: form.local.trim(),
  };
}

// Uma tentativa mantém a chave até a resposta definitiva, inclusive após falha de conexão.
export function chaveDaReserva(
  anterior: { alvo: string; chave: string } | null,
  alvo: string,
  gerar: () => string
) {
  return anterior?.alvo === alvo ? anterior : { alvo, chave: gerar() };
}

export function podeEntrarNaFila(
  aula: Pick<Aula, 'status' | 'inicio' | 'vagas'>,
  agora = Date.now()
) {
  return (
    ['scheduled', 'confirmed'].includes(aula.status) &&
    Date.parse(aula.inicio) > agora &&
    vagasDaAula(aula) === 0
  );
}
