import type { Api } from '../../../lib/treinopp';
import type { UserRole } from '../../../auth/session';

export const dashboardRoutes = {
  home: '/',
  central: '/central/',
  account: '/account/',
  notifications: '/notificacao/list/',
  community: '/comunidade/',
  monitoring: '/acompanhamento/',
  inbox: '/atendimento/',
  channels: '/atendimento/configuracao/',
  automations: '/atendimento/automacao/',
  cash: '/caixa/',
  ai: '/inteligencia/',
  students: '/aluno/list/',
  classes: '/aula/list/',
  trainers: '/treinador/list/',
  workouts: '/treino/list/',
  plans: '/plans/list/',
  team: '/management/user/list/',
  academy: '/account/academia/',
  preferences: '/account/notifications/',
  agenda: (id: number) => '/treinador/' + id + '/agenda/',
  evaluations: (id: number) => '/treinador/' + id + '/avaliacoes/',
} as const;

type NavigationItem = { title: string; path: string; icon: string };
type NavigationGroup = { subheader: string; items: NavigationItem[] };

export function dashboardNavigation(
  role: UserRole | undefined,
  trainerId?: number | null,
  type?: Api['Vinculo']['tipo']
): NavigationGroup[] {
  if (!role) return [];
  const operation = role === 'OWNER' || role === 'SUPPORT' || role === 'TRAINER';
  const training = role === 'OWNER' || role === 'TRAINER';
  const management = role === 'OWNER' || role === 'SUPPORT';
  const groups: NavigationGroup[] = [
    {
      subheader: 'Operação',
      items: [
        { title: 'Dashboard', path: dashboardRoutes.home, icon: 'dashboard' },
        ...(training
          ? [
              {
                title:
                  type === 'personal' || role === 'TRAINER'
                    ? 'Central do personal'
                    : 'Central de gestão',
                path: dashboardRoutes.central,
                icon: 'analytics',
              },
            ]
          : []),
        ...(operation
          ? [
              { title: 'Aulas', path: dashboardRoutes.classes, icon: 'course' },
              {
                title: role === 'TRAINER' ? 'Meus alunos' : 'Alunos',
                path: dashboardRoutes.students,
                icon: 'user',
              },
              { title: 'Acompanhamento', path: dashboardRoutes.monitoring, icon: 'analytics' },
            ]
          : []),
        ...(training ? [{ title: 'Treinos', path: dashboardRoutes.workouts, icon: 'kanban' }] : []),
        ...(management
          ? [{ title: 'Lista de treinadores', path: dashboardRoutes.trainers, icon: 'job' }]
          : []),
        ...(role === 'TRAINER' && trainerId && Number.isSafeInteger(trainerId) && trainerId > 0
          ? [
              { title: 'Minha agenda', path: dashboardRoutes.agenda(trainerId), icon: 'calendar' },
              {
                title: 'Avaliações',
                path: dashboardRoutes.evaluations(trainerId),
                icon: 'analytics',
              },
            ]
          : []),
      ],
    },
    {
      subheader: 'Comunicação',
      items: [
        ...(operation
          ? [
              { title: 'Atendimento', path: dashboardRoutes.inbox, icon: 'chat' },
              { title: 'Agentes de IA', path: dashboardRoutes.ai, icon: 'parameter' },
            ]
          : []),
        ...(role === 'OWNER'
          ? [
              { title: 'WhatsApp', path: dashboardRoutes.channels, icon: 'tour' },
              { title: 'Automações', path: dashboardRoutes.automations, icon: 'calendar' },
            ]
          : []),
        { title: 'Avisos', path: dashboardRoutes.notifications, icon: 'mail' },
        { title: 'Comunidade', path: dashboardRoutes.community, icon: 'chat' },
      ],
    },
    {
      subheader: 'Gestão',
      items:
        role === 'OWNER'
          ? [
              { title: 'Planos', path: dashboardRoutes.plans, icon: 'invoice' },
              { title: 'Financeiro', path: dashboardRoutes.cash, icon: 'banking' },
              { title: 'Equipe administrativa', path: dashboardRoutes.team, icon: 'user' },
              {
                title: type === 'personal' ? 'Meu espaço' : 'Minha academia',
                path: dashboardRoutes.academy,
                icon: 'folder',
              },
            ]
          : [],
    },
    {
      subheader: 'Conta',
      items: [
        { title: 'Meu perfil', path: dashboardRoutes.account, icon: 'user' },
        { title: 'Preferências de avisos', path: dashboardRoutes.preferences, icon: 'parameter' },
      ],
    },
  ];
  return groups.filter((group) => group.items.length > 0);
}

export type DashboardQuery = {
  key: 'students' | 'classes' | 'trainers' | 'agenda' | 'reservations' | 'inactive';
  path: string;
};

export function dashboardQueries(
  role: UserRole | undefined,
  trainerId: number | null | undefined,
  now: number,
  options: { pageSizeInativos?: number } = {}
): DashboardQuery[] {
  const period = new URLSearchParams({
    inicio: new Date(now).toISOString(),
    fim: new Date(now + 7 * 86400000).toISOString(),
    page: '0',
    pageSize: '5',
  });
  if (role === 'USER')
    return [
      {
        key: 'reservations',
        path:
          '/minhas-reservas?inicio=' +
          encodeURIComponent(new Date(now).toISOString()) +
          '&cancelada=false&page=0&pageSize=5',
      },
    ];
  if (role === 'TRAINER') {
    if (!Number.isSafeInteger(trainerId) || Number(trainerId) <= 0) return [];
    return [
      { key: 'students', path: '/alunos?page=0&pageSize=1&status=ativo&treinadorId=' + trainerId },
      { key: 'agenda', path: '/treinadores/' + trainerId + '/agenda?' + period.toString() },
    ];
  }
  if (role === 'OWNER' || role === 'SUPPORT') {
    const queries: DashboardQuery[] = [
      { key: 'students', path: '/alunos?page=0&pageSize=1&status=ativo' },
      { key: 'classes', path: '/aulas?' + period.toString() + '&proximas=true' },
    ];
    if (role === 'OWNER') {
      queries.push({ key: 'trainers', path: '/treinadores?page=0&pageSize=1&status=ativo' });
      queries.push({
        key: 'inactive',
        path: '/acompanhamento/inativos?dias=14&page=0&pageSize=' + (options.pageSizeInativos ?? 1),
      });
    }
    return queries;
  }
  return [];
}

export function ocupacaoAula(item: DashboardEvent) {
  if (
    !('capacidade' in item) ||
    !('vagas' in item) ||
    !Number.isSafeInteger(item.capacidade) ||
    !Number.isSafeInteger(item.vagas) ||
    item.capacidade <= 0 ||
    item.vagas < 0 ||
    item.vagas > item.capacidade
  )
    return null;
  return {
    ocupadas: item.capacidade - item.vagas,
    capacidade: item.capacidade,
    percentual: ((item.capacidade - item.vagas) / item.capacidade) * 100,
  };
}

export function escalaCaixa(dados: Api['CaixaMensal']) {
  const valores = [dados.recebimentosCentavos, dados.despesasCentavos, dados.estornosCentavos];
  const maximo = Math.max(...valores);
  return valores.map((valor) => (maximo > 0 ? (valor / maximo) * 100 : 0));
}

export function podeConsultarCaixa(role: UserRole | undefined) {
  return role === 'OWNER';
}

export function saudacao(now: number, fuso?: string, nome?: string) {
  const hora = fuso
    ? Number(
        new Intl.DateTimeFormat('pt-BR', {
          hour: '2-digit',
          hourCycle: 'h23',
          timeZone: fuso,
        }).format(now)
      )
    : null;
  const periodo =
    hora === null ? 'Olá' : hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  const primeiro = nome?.trim().split(/\s+/)[0];
  return periodo + (primeiro && !nome?.includes('@') ? ', ' + primeiro : '') + '!';
}

export type Destaque = { tema: string; titulo: string; texto: string; acao: string; href: string };

export function destaquesDoDia({
  role,
  trainerId,
  now,
  fuso,
  eventos,
  inativos,
}: {
  role?: UserRole;
  trainerId?: number | null;
  now: number;
  fuso?: string;
  eventos?: DashboardEvent[];
  inativos?: number;
}) {
  const lista: Destaque[] = [];
  const proximo = eventos && upcomingEvents(eventos, now)[0];
  const gestao = role === 'OWNER' || role === 'SUPPORT';
  const agenda =
    role === 'TRAINER' && trainerId && trainerId > 0 ? dashboardRoutes.agenda(trainerId) : null;
  if (proximo && fuso && (gestao || agenda || role === 'USER')) {
    const inicio = new Date(proximo.inicio);
    const data = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso });
    const dia = data.format(inicio) === data.format(now) ? 'Hoje' : data.format(inicio);
    const horario = new Intl.DateTimeFormat('pt-BR', {
      timeZone: fuso,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(inicio);
    const minutos = Math.ceil((Date.parse(proximo.inicio) - now) / 60_000);
    const ocupacao = gestao ? ocupacaoAula(proximo) : null;
    const vagas = ocupacao && ocupacao.capacidade - ocupacao.ocupadas;
    lista.push({
      tema:
        minutos <= 60
          ? minutos <= 0
            ? 'Começando agora'
            : 'Começa em ' + minutos + ' min'
          : role === 'USER'
            ? 'Sua próxima reserva'
            : 'Próximo horário',
      titulo:
        proximo.nome || ('tipo' in proximo && proximo.tipo === 'avaliacao' ? 'Avaliação' : 'Aula'),
      texto: [
        dia + ' às ' + horario,
        proximo.local,
        vagas === null
          ? ''
          : vagas === 0
            ? 'Turma cheia'
            : vagas === 1
              ? '1 vaga livre'
              : vagas + ' vagas livres',
      ]
        .filter(Boolean)
        .join(' · '),
      acao: agenda ? 'Ver minha agenda' : role === 'USER' ? 'Meu perfil' : 'Ver agenda',
      href: agenda || (role === 'USER' ? dashboardRoutes.account : dashboardRoutes.classes),
    });
  }
  if (role === 'OWNER' && inativos && inativos > 0) {
    lista.push({
      tema: 'Acompanhamento',
      titulo: 'Hora de retomar o contato',
      texto:
        (inativos === 1
          ? '1 aluno está inativo ou sem atividade'
          : inativos + ' alunos estão inativos ou sem atividade') +
        ' há pelo menos 14 dias. Veja o histórico antes de chamar.',
      acao: 'Ver alunos',
      href: dashboardRoutes.monitoring + '?dias=14',
    });
  }
  if (gestao && eventos?.length === 0) {
    lista.push({
      tema: 'Agenda da semana',
      titulo: 'Vamos abrir uma turma?',
      texto:
        'Não há aulas nos próximos 7 dias. Escolha o horário, o espaço e quem vai conduzir a aula.',
      acao: 'Abrir aulas',
      href: dashboardRoutes.classes,
    });
  }
  if (role === 'OWNER' || role === 'TRAINER') {
    lista.push({
      tema: 'Dica TreinOPP',
      titulo: 'Um treino para cada objetivo',
      texto: 'Monte uma ficha com os exercícios da biblioteca e use o modelo com outros alunos.',
      acao: 'Montar treino',
      href: dashboardRoutes.workouts,
    });
  }
  if (role === 'SUPPORT') {
    lista.push({
      tema: 'Recepção',
      titulo: 'Como estão as conversas?',
      texto: 'Confira as mensagens dos alunos e acompanhe os pedidos que precisam de resposta.',
      acao: 'Atendimento',
      href: dashboardRoutes.inbox,
    });
  }
  if (role === 'OWNER') {
    lista.push({
      tema: 'Financeiro',
      titulo: 'NFS-e após o pagamento',
      texto:
        'Confira o certificado da academia e escolha quais planos podem gerar notas automaticamente.',
      acao: 'Conferir emissão',
      href: dashboardRoutes.cash + '?aba=fiscal',
    });
  }
  if (role === 'USER') {
    lista.push({
      tema: 'Comunidade',
      titulo: 'Treinar fica melhor em grupo',
      texto: 'Acompanhe as publicações da sua comunidade e compartilhe suas conquistas.',
      acao: 'Comunidade',
      href: dashboardRoutes.community,
    });
  }
  return lista;
}

export type DashboardEvent = Api['Aula'] | Api['MinhaReserva'] | Api['CompromissoTreinador'];

export function chaveEventoDashboard(event: DashboardEvent) {
  return ('tipo' in event ? event.tipo : 'reserva') + '-' + event.id + '-' + event.inicio;
}

export function upcomingEvents<T extends DashboardEvent>(items: T[], now: number): T[] {
  return items
    .filter(
      (item) =>
        !('cancelada' in item && item.cancelada) &&
        !('canceladaEm' in item && item.canceladaEm) &&
        !('status' in item && ['cancelled', 'completed'].includes(item.status)) &&
        Number.isFinite(Date.parse(item.inicio)) &&
        Date.parse(item.inicio) >= now
    )
    .sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
}
