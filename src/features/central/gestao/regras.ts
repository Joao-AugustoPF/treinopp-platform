import type { Api } from '../../../lib/treinopp';
import type { UserRole } from '../../../auth/session';

const operacao = [
  ['alunos', 'Alunos', 'solar:users-group-rounded-bold-duotone'],
  ['agenda', 'Agenda', 'solar:calendar-bold-duotone'],
  ['historico', 'Evolução', 'solar:history-bold'],
] as const;
const gestao = [
  ['relatorios', 'Relatórios', 'solar:chart-2-bold-duotone'],
  ['estoque', 'Loja', 'solar:clipboard-check-bold-duotone'],
  ['comissoes', 'Comissões', 'solar:dollar-minimalistic-bold'],
  ['auditoria', 'Auditoria', 'solar:shield-user-bold-duotone'],
] as const;
const rede = ['rede', 'Redes', 'solar:home-angle-bold-duotone'] as const;

export function abasDaCentral(papel?: UserRole, tipo?: Api['Vinculo']['tipo']) {
  if (papel === 'TRAINER') return [...operacao];
  if (papel !== 'OWNER') return [];
  return [...operacao, ...gestao, ...(tipo === 'academia' ? [rede] : [])];
}

export function consultarCarteira(q: string, filtro: string, page: number) {
  const qs = new URLSearchParams({ q: q.trim(), filtro, page: String(page), pageSize: '10' });
  return '/alunos?' + qs.toString();
}

export function proporcao(n: number, d: number) {
  return d
    ? new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 }).format(n / d)
    : '—';
}

export function consolidar(unidades: Api['CentralIndicadores'][]) {
  const total = {
    mensalidadesCentavos: 0,
    vendasCentavos: 0,
    base: 0,
    retidos: 0,
    emAtraso: 0,
    vencidas: 0,
    atrasoCentavos: 0,
    reservas: 0,
    vagas: 0,
    aulas: 0,
  };
  const chaves = Object.keys(total) as (keyof typeof total)[];
  for (const unidade of unidades) for (const campo of chaves) total[campo] += unidade[campo];
  return total;
}

const modulos: Record<string, string> = {
  academia: 'Espaço',
  alunos: 'Alunos',
  treinadores: 'Treinadores',
  treinos: 'Treinos',
  'modelos-treino': 'Modelos de treino',
  'equipamentos-treino': 'Equipamentos',
  exercicios: 'Exercícios',
  planos: 'Planos',
  aulas: 'Aulas',
  'series-aulas': 'Séries de aulas',
  assinaturas: 'Assinaturas',
  matriculas: 'Matrículas',
  regras: 'Regras',
  movimentos: 'Movimentos',
  mensalidades: 'Mensalidades',
  pagamentos: 'Pagamentos',
  despesas: 'Despesas',
  equipe: 'Equipe',
  vinculos: 'Vínculos',
  ia: 'Inteligência artificial',
  avisos: 'Avisos',
  whatsapp: 'WhatsApp',
  atendimento: 'Atendimento',
  central: 'Central',
  produtos: 'Produtos',
  vendas: 'Vendas',
  comissoes: 'Comissões',
  fiscal: 'Fiscal',
  reservas: 'Reservas',
  avaliacoes: 'Avaliações',
  perfil: 'Perfil',
  configuracao: 'Configuração',
  movimentacoes: 'Movimentação',
  historico: 'Histórico',
  espera: 'Espera',
  triagem: 'Triagem',
  acompanhamento: 'Acompanhamento',
  redes: 'Redes',
  convites: 'Convites',
  estorno: 'Estorno',
  'avaliacoes-fisicas': 'Avaliações físicas',
  notificacoes: 'Notificações',
  distribuicao: 'Distribuição',
};

export function descreverAcao(e: Api['CentralAcao']) {
  const partes = e.rota.split('/').filter((p) => p && !p.startsWith('{'));
  const modulo = partes.map((p) => modulos[p] ?? p.replaceAll('-', ' ')).join(' · ') || 'Espaço';
  const acao = { POST: 'Registro', PUT: 'Atualização', PATCH: 'Alteração', DELETE: 'Remoção' }[
    e.metodo
  ];
  return { modulo, acao };
}
