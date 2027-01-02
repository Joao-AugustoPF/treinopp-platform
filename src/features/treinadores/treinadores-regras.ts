import type { Api } from '../../lib/treinopp';

export type EstadoTreinador = Api['Treinador']['status'];
export function identificadorTreinadorValido(id: string | number) {
  return /^[1-9]\d*$/.test(String(id)) && Number.isSafeInteger(Number(id));
}

export function chaveTreinadoresDoEscopo(
  chave: unknown,
  conta: string | undefined,
  academia: string,
  papel: string | undefined
) {
  return (
    Array.isArray(chave) &&
    chave[0] === 'treinadores' &&
    chave[1] === conta &&
    chave[2] === academia &&
    chave[3] === papel
  );
}

export function consultaAlunosTreinador(pagina: number, busca: string, treinadorId?: number) {
  if (
    !Number.isInteger(pagina) ||
    pagina < 0 ||
    (treinadorId !== undefined && !identificadorTreinadorValido(treinadorId))
  )
    throw new Error('Filtro de alunos inválido.');
  const params = new URLSearchParams({ page: String(pagina), pageSize: '20' });
  if (busca.trim()) params.set('q', busca.trim());
  if (treinadorId !== undefined) params.set('treinadorId', String(treinadorId));
  return params.toString();
}

export function consultaAvaliacoesTreinador(treinadorId: number, pagina?: number) {
  if (
    !identificadorTreinadorValido(treinadorId) ||
    (pagina !== undefined && (!Number.isInteger(pagina) || pagina < 0))
  )
    throw new Error('Filtro de avaliações inválido.');
  const params = new URLSearchParams({ treinadorId: String(treinadorId) });
  if (pagina !== undefined) {
    params.set('page', String(pagina));
    params.set('pageSize', '10');
  }
  return params.toString();
}

export function dataEmPortugues(data: string) {
  if (!dataCivilValida(data)) throw new Error('Data inválida.');
  const [ano, mes, dia] = data.split('-');
  return dia + '/' + mes + '/' + ano;
}

export function horarioEmPortugues(local: string) {
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(local))
    throw new Error('Horário local inválido.');
  return dataEmPortugues(local.slice(0, 10)) + ' ' + local.slice(11);
}
export const estadosTreinador: Record<EstadoTreinador, string> = {
  ativo: 'Ativo',
  inativo: 'Inativo',
  ferias: 'Férias',
  afastado: 'Afastado',
};

export function consultaTreinadores(pagina: number, tamanho: number, busca: string, status = '') {
  if (
    !Number.isInteger(pagina) ||
    pagina < 0 ||
    !Number.isInteger(tamanho) ||
    tamanho < 1 ||
    tamanho > 100
  )
    throw new Error('Paginação inválida.');
  const params = new URLSearchParams({ page: String(pagina), pageSize: String(tamanho) });
  if (busca.trim()) params.set('q', busca.trim());
  if (status) {
    if (!Object.hasOwn(estadosTreinador, status)) throw new Error('Status inválido.');
    params.set('status', status);
  }
  return params.toString();
}

export type FormTreinador = {
  nome: string;
  email: string;
  telefone: string;
  dataNascimento: string;
  cpf: string;
  endereco: Required<Api['EnderecoCadastro']>;
  status: EstadoTreinador;
  foto: string;
  exibirFotoNaAgenda: boolean;
  especialidades: string[];
  biografia: string;
  certificacoes: string;
};

export function formularioTreinador(t?: Api['Treinador']): FormTreinador {
  return {
    nome: t?.nome ?? '',
    email: t?.email ?? '',
    telefone: t?.telefone ?? '',
    dataNascimento: t?.dataNascimento ?? '',
    cpf: t?.cpf ?? '',
    endereco: {
      logradouro: t?.endereco?.logradouro ?? '',
      numero: t?.endereco?.numero ?? '',
      complemento: t?.endereco?.complemento ?? '',
      bairro: t?.endereco?.bairro ?? '',
      cidade: t?.endereco?.cidade ?? '',
      estado: t?.endereco?.estado ?? '',
      cep: t?.endereco?.cep ?? '',
    },
    status: t?.status ?? 'ativo',
    foto: t?.foto ?? '',
    exibirFotoNaAgenda: !!t?.fotoAgendaId && t.fotoAgendaId === t.fotoId,
    especialidades: t?.especialidades ?? [],
    biografia: t?.biografia ?? '',
    certificacoes: t?.certificacoes?.join('\n') ?? '',
  };
}

export function treinadorAlterado(atual: FormTreinador, inicial: FormTreinador) {
  return JSON.stringify(atual) !== JSON.stringify(inicial);
}

export function especialidadesUnicas(nomes: string[]) {
  const vistos = new Set<string>();
  return nomes
    .map((n) => n.trim().replace(/\s+/gu, ' '))
    .filter((nome) => {
      const chave = nome.toLocaleLowerCase('pt-BR');
      if (!nome || vistos.has(chave)) return false;
      vistos.add(chave);
      return true;
    });
}

export function treinadorParaApi(
  form: FormTreinador,
  inicial?: FormTreinador,
  fotoId?: number | null,
  fotoInicialId?: number
): Api['EditarTreinador'] {
  const retrato = fotoId === undefined ? fotoInicialId : fotoId;
  const mudouVisibilidade = form.exibirFotoNaAgenda !== !!inicial?.exibirFotoNaAgenda;
  const endereco = Object.fromEntries(
    Object.entries(form.endereco)
      .map(([chave, valor]) => [
        chave,
        chave === 'cep' && valor !== inicial?.endereco.cep
          ? valor.replace(/\D/g, '')
          : valor.trim(),
      ])
      .filter(([, valor]) => valor)
  );
  return {
    nome: form.nome.trim(),
    email: form.email.trim(),
    telefone:
      form.telefone === inicial?.telefone ? form.telefone : form.telefone.replace(/[^\d+]/g, ''),
    status: form.status,
    ...(fotoId === undefined ? { foto: form.foto.trim() } : { fotoId }),
    ...(mudouVisibilidade || fotoId !== undefined
      ? { fotoAgendaId: form.exibirFotoNaAgenda ? retrato : null }
      : {}),
    biografia: form.biografia.trim(),
    especialidades: especialidadesUnicas(form.especialidades),
    certificacoes: form.certificacoes
      .split('\n')
      .map((v) => v.trim())
      .filter(Boolean),
    ...(form.dataNascimento ? { dataNascimento: form.dataNascimento } : {}),
    ...(form.cpf.trim()
      ? { cpf: form.cpf === inicial?.cpf ? form.cpf : form.cpf.replace(/\D/g, '') }
      : {}),
    ...(Object.keys(endereco).length ? { endereco } : {}),
  };
}

export type FalhaCadastroTreinador = {
  campo:
    | 'nome'
    | 'email'
    | 'telefone'
    | 'cep'
    | 'cpf'
    | 'dataNascimento'
    | 'foto'
    | 'certificacoes'
    | 'biografia'
    | 'especialidades';
  mensagem: string;
};

export function falhaCadastroTreinador(
  f: FormTreinador,
  hoje: string,
  inicial?: FormTreinador,
  telefoneValido?: (valor: string) => boolean
): FalhaCadastroTreinador | null {
  if (!f.nome.trim() || f.nome.trim().length > 160)
    return { campo: 'nome', mensagem: 'Informe um nome de até 160 caracteres.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()) || f.email.length > 254)
    return { campo: 'email', mensagem: 'Informe um e-mail válido.' };
  if (f.telefone.length > 40 || f.foto.length > 2048 || f.biografia.length > 4000)
    return {
      campo: f.telefone.length > 40 ? 'telefone' : f.foto.length > 2048 ? 'foto' : 'biografia',
      mensagem: 'Um dos campos excede o limite permitido.',
    };
  if (
    f.telefone &&
    f.telefone !== inicial?.telefone &&
    telefoneValido &&
    !telefoneValido(f.telefone)
  )
    return { campo: 'telefone', mensagem: 'Informe um telefone válido com DDD.' };
  if (
    f.endereco.cep &&
    f.endereco.cep !== inicial?.endereco.cep &&
    !/^\d{5}-?\d{3}$/.test(f.endereco.cep)
  )
    return { campo: 'cep', mensagem: 'Informe um CEP completo.' };
  if (f.cpf && !/^(\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(f.cpf.trim()))
    return { campo: 'cpf', mensagem: 'Informe um CPF válido.' };
  if (f.dataNascimento && (!dataCivilValida(f.dataNascimento) || f.dataNascimento > hoje))
    return { campo: 'dataNascimento', mensagem: 'Informe uma data de nascimento válida.' };
  const { especialidades = [], certificacoes = [] } = treinadorParaApi(f);
  if (especialidades.length > 30 || especialidades.some((v) => v.length > 120))
    return {
      campo: 'especialidades',
      mensagem: 'Informe até 30 especialidades com até 120 caracteres cada.',
    };
  if (certificacoes.length > 50 || certificacoes.some((v) => v.length > 160))
    return {
      campo: 'certificacoes',
      mensagem: 'Informe até 50 certificações com até 160 caracteres cada.',
    };
  return null;
}

export function validarTreinador(
  f: FormTreinador,
  hoje: string,
  inicial?: FormTreinador,
  telefoneValido?: (valor: string) => boolean
) {
  return falhaCadastroTreinador(f, hoje, inicial, telefoneValido)?.mensagem ?? null;
}

export function dataCivilValida(data: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data.startsWith('0000')) return false;
  const instante = new Date(data + 'T00:00:00Z');
  return !Number.isNaN(instante.getTime()) && instante.toISOString().slice(0, 10) === data;
}

export function podeGerirTreinadores(papel?: string) {
  return papel === 'OWNER';
}
export function podeEditarDisponibilidade(
  papel: string | undefined,
  vinculo: number | undefined,
  id: number
) {
  return papel === 'OWNER' || (papel === 'TRAINER' && vinculo === id && id > 0);
}
export function podeConsultarClinica(
  papel: string | undefined,
  vinculo: number | undefined,
  aluno: Pick<Api['Aluno'], 'treinadorId'>
) {
  return papel === 'TRAINER' && !!vinculo && aluno.treinadorId === vinculo;
}

export function minutoDeHora(hora: string): number {
  if (hora === '24:00') return 1440;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) throw new Error('Hora inválida.');
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}
export function horaDeMinuto(minuto: number): string {
  if (!Number.isInteger(minuto) || minuto < 0 || minuto > 1440) throw new Error('Minuto inválido.');
  return (
    String(Math.floor(minuto / 60)).padStart(2, '0') + ':' + String(minuto % 60).padStart(2, '0')
  );
}
export function validarDisponibilidade(horarios: Api['HorarioSemanal'][]): string | null {
  if (horarios.length > 100) return 'Limite de 100 períodos semanais.';
  for (const [i, h] of horarios.entries()) {
    if (
      ![h.diaSemana, h.inicioMinuto, h.fimMinuto, h.duracaoMinutos, h.intervaloMinutos].every(
        Number.isInteger
      ) ||
      h.diaSemana < 0 ||
      h.diaSemana > 6 ||
      h.inicioMinuto < 0 ||
      h.fimMinuto > 1440 ||
      h.fimMinuto <= h.inicioMinuto ||
      h.duracaoMinutos < 5 ||
      h.duracaoMinutos > h.fimMinuto - h.inicioMinuto ||
      h.intervaloMinutos < 0 ||
      h.intervaloMinutos > 1440 ||
      !h.local.trim() ||
      h.local.trim().length > 160
    )
      return 'Revise os dias, horários, duração, intervalo e local.';
    if (
      horarios
        .slice(0, i)
        .some(
          (b) =>
            b.diaSemana === h.diaSemana &&
            h.inicioMinuto < b.fimMinuto &&
            b.inicioMinuto < h.fimMinuto
        )
    )
      return 'Os períodos semanais não podem se sobrepor.';
  }
  return null;
}

export function validarPeriodo(inicio: string, fim: string): boolean {
  const offset = /(Z|[+-]\d\d:\d\d)$/i;
  return (
    offset.test(inicio) &&
    offset.test(fim) &&
    Number.isFinite(Date.parse(inicio)) &&
    Number.isFinite(Date.parse(fim)) &&
    Date.parse(inicio) < Date.parse(fim)
  );
}

export const metricasFisicas = {
  weight: ['Peso', 'kg'],
  body_fat_pct: ['Gordura corporal', '%'],
  lean_mass_pct: ['Massa magra', '%'],
  bmi: ['IMC', 'kg/m2'],
  muscle_mass: ['Massa muscular', 'kg'],
  bone_mass: ['Massa óssea', 'kg'],
  body_water_pct: ['Água corporal', '%'],
  bmr: ['Metabolismo basal', 'kcal/dia'],
  metabolic_age: ['Idade metabólica', 'anos'],
  visceral_fat: ['Gordura visceral', 'nivel'],
  waist_circ: ['Cintura', 'cm'],
  hip_circ: ['Quadril', 'cm'],
  wh_ratio: ['Relação cintura/quadril', 'razao'],
  chest_circ: ['Tórax', 'cm'],
  arm_circ: ['Braço', 'cm'],
  thigh_circ: ['Coxa', 'cm'],
  calf_circ: ['Panturrilha', 'cm'],
  rest_hr: ['Frequência cardíaca', 'bpm'],
  bp_systolic: ['Pressão sistólica', 'mmHg'],
  bp_diastolic: ['Pressão diastólica', 'mmHg'],
  vo2max: ['VO₂ máximo', 'ml/kg/min'],
  height: ['Altura', 'cm'],
  body_temp: ['Temperatura corporal', '°C'],
} as const satisfies Record<
  Api['MetricaFisicaEntrada']['tipo'],
  readonly [string, Api['MetricaFisicaEntrada']['unidade']]
>;

export function metricaParaApi(
  tipo: Api['MetricaFisicaEntrada']['tipo'],
  valor: string
): Api['MetricaFisicaEntrada'] {
  const unidade = metricasFisicas[tipo][1];
  const numero = Number(valor.replace(',', '.'));
  if (!valor.trim() || !Number.isFinite(numero) || numero <= 0 || (unidade === '%' && numero > 100))
    throw new Error('Informe uma medida válida.');
  return { tipo, valor: numero, unidade };
}

export function validarMetricas(metricas: Api['MetricaFisicaEntrada'][]) {
  return (
    metricas.length > 0 &&
    new Set(metricas.map((m) => m.tipo)).size === metricas.length &&
    metricas.every(
      (m) =>
        metricasFisicas[m.tipo]?.[1] === m.unidade &&
        Number.isFinite(m.valor) &&
        m.valor > 0 &&
        (m.unidade !== '%' || m.valor <= 100)
    )
  );
}

export function erroTreinadores(error: unknown): string {
  if (typeof error === 'object' && error && 'status' in error) {
    switch (error.status) {
      case 401:
        return 'Sua sessão expirou. Entre novamente.';
      case 403:
        return 'Seu vínculo não permite esta operação.';
      case 404:
        return 'O recurso não foi encontrado nesta academia.';
      case 409:
        return 'O horário ou cadastro entrou em conflito. Atualize os dados e tente novamente.';
      case 503:
        return 'Serviço indisponível. Tente novamente.';
      default:
        break;
    }
  }
  return error instanceof Error ? error.message : 'Não foi possível concluir a operação.';
}
