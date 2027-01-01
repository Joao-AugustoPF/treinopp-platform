import type { Api } from 'src/lib/treinopp';
import type { UserRole, Selection } from 'src/auth/session';

export type Perfil = Api['PerfilAgenteIA'];
export type Agente = Api['AgenteIA'];
export type Tarefa = Api['TarefaIA'];
export type Ordem = Api['OrdemIA'];
export type Mudanca = Api['MudancaTarefaIA'];
export type Mesa = Api['MesaIA'];

export type Fonte = Api['FonteIA'];
export const titulos: Record<Fonte, string> = {
  exercicios: 'Exercícios',
  modelos: 'Modelos de treino',
  equipamentos: 'Equipamentos',
  especialidades: 'Especialidades',
  frequencia: 'Presenças',
  treinos: 'Treinos dos alunos',
  aulas: 'Próximas aulas',
  espacos: 'Espaços de aula',
  planos: 'Planos ativos',
  produtos: 'Loja',
  biblioteca: 'Minha biblioteca',
};
const fontesDeTreino: Fonte[] = ['exercicios', 'modelos', 'equipamentos', 'frequencia', 'treinos'];
export const chaveMesa = (s?: Selection | null) =>
  s ? ['mesa-ia', s.academyId, s.accountId, s.role] : null;
export const personal: Perfil = {
  nome: 'Personal',
  instrucoes:
    'Ajude o treinador a planejar a semana. Compare os indicadores disponíveis e sugira ações de acompanhamento. Use os modelos e materiais cadastrados. Não prescreva exercícios individuais.',
  fontes: fontesDeTreino,
};
export const podeUsarTreinos = (papel?: UserRole) => papel === 'OWNER' || papel === 'TRAINER';
export const podeUsarFonte = (fonte: Fonte, papel?: UserRole) => {
  if (fonte === 'produtos') return papel === 'OWNER';
  if (fontesDeTreino.includes(fonte)) return podeUsarTreinos(papel);
  return podeUsarTreinos(papel) || papel === 'SUPPORT';
};

export function resumoFontes(perfil: Perfil) {
  const fontes = perfil.fontes.map((f) => titulos[f]);
  if (perfil.conhecimento) fontes.push('Conhecimento próprio');
  if (!fontes.length) return 'Só instruções';
  return fontes.length === 1 ? fontes[0] : fontes.length + ' fontes';
}
export const agentesBase: Perfil[] = [
  {
    nome: 'Recepção',
    instrucoes:
      'Atue como recepcionista. Escreva uma mensagem breve e acolhedora para o WhatsApp, terminando com uma pergunta que facilite o próximo passo. Evite promessas e descontos.',
    fontes: ['planos'],
  },
  {
    nome: 'Agenda',
    instrucoes:
      'Organize as aulas por dia e horário no fuso informado. Destaque as vagas observadas sem garanti-las. Nunca afirme que uma reserva foi feita.',
    fontes: ['aulas'],
  },
  {
    nome: 'Comunicação',
    instrucoes:
      'Escreva um comunicado para a comunidade da academia com título curto, texto em português claro e convite para participar. Use apenas informações confirmadas.',
    fontes: [],
  },
];

export const identidade = (nome: string) => {
  switch (nome) {
    case 'Personal':
      return { icone: 'solar:dumbbell-large-linear', cor: 'info' } as const;
    case 'Recepção':
      return { icone: 'solar:user-speak-bold-duotone', cor: 'primary' } as const;
    case 'Agenda':
      return { icone: 'solar:calendar-bold-duotone', cor: 'success' } as const;
    case 'Comunicação':
      return { icone: 'solar:letter-bold-duotone', cor: 'secondary' } as const;
    default:
      return { icone: 'solar:stars-bold-duotone', cor: 'info' } as const;
  }
};

export function sugestoes(mesa: Mesa, papel?: UserRole): Ordem[] {
  const lista: Ordem[] = [
    {
      agente: agentesBase[0],
      titulo: mesa.planosAtivos ? 'Apresentar os planos' : 'Receber um novo aluno',
      pedido: mesa.planosAtivos
        ? 'Apresente os planos, valores e duração. Convide a pessoa para uma visita.'
        : 'Dê boas-vindas e pergunte o objetivo e o turno de preferência.',
    },
    {
      agente: agentesBase[1],
      titulo: mesa.aulasHoje ? 'Divulgar as aulas de hoje' : 'Preparar a próxima turma',
      pedido: mesa.aulasHoje
        ? 'Resuma horários e vagas de hoje. Destaque as turmas que precisam de divulgação.'
        : 'Convide para a próxima aula com vagas. Sem horários, liste o que falta para abrir a turma.',
    },
    {
      agente: agentesBase[2],
      titulo: 'Incentivar o retorno',
      pedido: 'Convide quem parou de treinar a voltar. Ofereça ajuda sem pressionar.',
    },
  ];
  if (podeUsarTreinos(papel))
    lista.push({
      agente: personal,
      titulo: 'Revisar o mês de treinos',
      pedido:
        'Resuma as presenças e os treinos dos últimos 30 dias. Sugira três ações para a próxima semana com os recursos disponíveis.',
    });
  return lista;
}
export const colunas = [
  {
    id: 'pendente',
    nome: 'A fazer',
    cor: 'text.secondary',
  },
  {
    id: 'fila',
    nome: 'Em execução',
    cor: 'info.main',
  },
  {
    id: 'revisar',
    nome: 'Para revisar',
    cor: 'warning.main',
  },
  {
    id: 'concluida',
    nome: 'Concluídas',
    cor: 'success.main',
  },
] as const;
export const etapa = (t: Tarefa) =>
  t.estado === 'gerando' ? 'fila' : t.estado === 'falha' ? 'pendente' : t.estado;
export const ocupada = (t: Tarefa) => etapa(t) === 'fila';
export function movimento(t: Tarefa, destino: string): Mudanca['acao'] | null {
  if ((t.estado === 'pendente' || t.estado === 'falha') && destino === 'fila') return 'executar';
  if (t.estado === 'fila' && destino === 'pendente' && !t.trabalho.entregas.length)
    return 'retirar';
  if (t.estado === 'revisar' && destino === 'concluida') return 'concluir';
  if (t.estado === 'concluida' && destino === 'revisar') return 'reabrir';
  return null;
}
export function descreverFalha(status?: number) {
  if (status === 409)
    return 'Esta tarefa ou agente mudou em outra aba. Feche a janela e confira a versão atual.';
  if (status === 403) return 'Verifique o acesso ao espaço e a ativação do chat da equipe.';
  if (status === 429) return 'Sem cota disponível hoje. Sua tarefa pode ser retomada depois.';
  if (status === 400)
    return 'Confira os campos e remova telefones, e-mails, documentos ou credenciais.';
  return '';
}
