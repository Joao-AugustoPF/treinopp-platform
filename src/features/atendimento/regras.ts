import type { Api } from '../../lib/treinopp';

export type Conversa = Api['ConversaAtendimentoWhatsApp'];
export type Mensagem = Api['MensagemAtendimentoWhatsApp'];
export type Acao = Api['AcaoAtendimentoWhatsApp']['acao'];
export type Filtros = {
  aluno: string;
  estado: '' | Conversa['estado'];
  minhas: boolean;
  resumo: string;
  canal: '' | Conversa['provedor'];
  responsavel: string;
  dia: string;
  inicio: string;
  fim: string;
};

export const filtrosIniciais = (aluno = ''): Filtros => ({
  aluno,
  estado: '',
  minhas: false,
  resumo: '',
  canal: '',
  responsavel: '',
  dia: '',
  inicio: '',
  fim: '',
});

export function quantidadeFiltrosAvancados(f: Filtros) {
  return [f.aluno, f.responsavel, f.canal, f.resumo.trim(), f.dia, f.inicio, f.fim].filter(Boolean)
    .length;
}

export function limparFiltrosConversa(): Filtros {
  return filtrosIniciais();
}
export function idValido(valor: string | null) {
  return valor && /^[1-9]\d*$/.test(valor) && Number.isSafeInteger(Number(valor)) ? valor : '';
}

export function consultaConversas(f: Filtros, page: number, tamanho: number) {
  if (
    !Number.isSafeInteger(page) ||
    page < 0 ||
    !Number.isSafeInteger(tamanho) ||
    tamanho < 1 ||
    tamanho > 100
  )
    throw new Error('Paginação inválida.');
  const params = new URLSearchParams({ page: String(page), pageSize: String(tamanho) });
  if (idValido(f.aluno)) params.set('alunoId', f.aluno);
  if (f.estado) params.set('estado', f.estado);
  if (f.minhas) params.set('minhas', 'true');
  return params.toString();
}

export function temFiltroLocal(f: Filtros) {
  return !!(f.resumo.trim() || f.canal || f.responsavel || f.dia || f.inicio || f.fim);
}

export function dataHora(valor: string | null, fuso: string) {
  if (!valor || !Number.isFinite(Date.parse(valor))) return 'Sem horário';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: fuso,
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(valor));
}

export function filtrarConversas(itens: Conversa[], f: Filtros, fuso: string) {
  const termo = f.resumo.trim().toLocaleLowerCase('pt-BR');
  const formato = new Intl.DateTimeFormat('sv-SE', {
    timeZone: fuso,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return itens.filter((c) => {
    if (termo && !(c.resumo ?? '').toLocaleLowerCase('pt-BR').includes(termo)) return false;
    if (f.canal && c.provedor !== f.canal) return false;
    if (f.responsavel === 'fila' && c.responsavelId !== null) return false;
    if (f.responsavel && f.responsavel !== 'fila' && String(c.responsavelId) !== f.responsavel)
      return false;
    if (f.dia || f.inicio || f.fim) {
      if (!c.ultimaMensagem || !Number.isFinite(Date.parse(c.ultimaMensagem))) return false;
      const partes = Object.fromEntries(
        formato.formatToParts(new Date(c.ultimaMensagem)).map((p) => [p.type, p.value])
      );
      const dia = `${partes.year}-${partes.month}-${partes.day}`;
      const hora = `${partes.hour}:${partes.minute}`;
      if (f.dia && f.dia !== dia) return false;
      if (f.inicio && hora < f.inicio) return false;
      if (f.fim && hora > f.fim) return false;
    }
    return true;
  });
}

export function podeResponder(c: Conversa, usuario: number, papel: string, disponivel: boolean) {
  return (
    c.estado === 'aberta' &&
    !c.bloqueio &&
    (c.responsavelId === usuario ||
      (c.responsavelId === null && disponivel && (papel === 'OWNER' || papel === 'SUPPORT')))
  );
}

export function acoesPermitidas(
  c: Conversa,
  usuario: number,
  papel: string,
  disponivel: boolean
): Acao[] {
  if (c.bloqueio === 'contato_alterado') return [];
  const meu = c.responsavelId === usuario;
  const gestao = papel === 'OWNER' || papel === 'SUPPORT';
  const dono = papel === 'OWNER';
  const fila = c.responsavelId === null;
  if (!gestao && !(papel === 'TRAINER' && meu)) return [];
  if (c.estado === 'encerrada') return meu || fila ? ['reabrir'] : [];
  const acoes: Acao[] = [];
  if (fila && gestao && disponivel) acoes.push('assumir');
  if (gestao && (fila || meu || dono)) acoes.push('transferir');
  if (!fila && (meu || dono)) acoes.push('enfileirar');
  if (meu || fila) acoes.push('encerrar');
  return acoes;
}

export function pedidoAcao(
  c: Conversa,
  acao: Acao,
  responsavelId?: number
): Api['AcaoAtendimentoWhatsApp'] {
  if (acao === 'transferir' && (!Number.isSafeInteger(responsavelId) || Number(responsavelId) < 1))
    throw new Error('Selecione o novo responsável.');
  return {
    acao,
    estadoEsperado: c.estado,
    responsavelEsperadoId: c.responsavelId,
    ...(acao === 'transferir' && { responsavelId }),
  };
}

export function mensagensOrdenadas(paginas: Mensagem[][]) {
  const unicas = new Map<number, Mensagem>();
  const progresso: Record<Mensagem['estado'], number> = {
    recebida: 0,
    reservada: 0,
    incerta: 0,
    enviada: 1,
    falha: 2,
    entregue: 3,
    lida: 4,
  };
  paginas.flat().forEach((m) => {
    const anterior = unicas.get(m.id);
    if (!anterior || progresso[m.estado] > progresso[anterior.estado]) unicas.set(m.id, m);
  });
  return [...unicas.values()].sort(
    (a, b) => Date.parse(a.ocorridaEm) - Date.parse(b.ocorridaEm) || a.id - b.id
  );
}

export type PosicaoHistorico = {
  altura: number;
  topo: number;
  pertoDoFim: boolean;
  primeiro: number;
  ultimo: number;
};

export function ajustarHistorico(
  anterior: PosicaoHistorico | null,
  atual: Pick<PosicaoHistorico, 'altura' | 'primeiro' | 'ultimo'>
) {
  if (!anterior) return atual.altura;
  if (anterior.primeiro !== atual.primeiro && anterior.ultimo === atual.ultimo)
    return anterior.topo + atual.altura - anterior.altura;
  return anterior.pertoDoFim ? atual.altura : null;
}
export function acessoRevogado(status: number | undefined) {
  return status === 401 || status === 403 || status === 404;
}

export function confirmacoesRecentes(
  revogadas: ReadonlyMap<number, number>,
  itens: Pick<Conversa, 'id'>[],
  consultaIniciadaEm: number
) {
  return itens
    .filter((c) => revogadas.has(c.id) && consultaIniciadaEm > (revogadas.get(c.id) ?? Infinity))
    .map((c) => c.id);
}

export function edicaoAtual(
  revogadas: ReadonlyMap<number, number>,
  versoes: ReadonlyMap<number, number>,
  id: number,
  versao: number
) {
  return !revogadas.has(id) && (versoes.get(id) ?? 0) === versao;
}

export function conversasVisiveis(itens: Conversa[], revogadas: ReadonlySet<number>) {
  return itens.filter((c) => !revogadas.has(c.id));
}

export type ExpectativaConversa = Pick<Conversa, 'id' | 'estado' | 'responsavelId'>;

export function mesmaConversa(c: Conversa, esperado: ExpectativaConversa) {
  return (
    c.id === esperado.id &&
    c.estado === esperado.estado &&
    c.responsavelId === esperado.responsavelId
  );
}

export function transferenciaValida(
  c: Conversa,
  esperado: ExpectativaConversa | null,
  usuario: number,
  papel: string,
  disponivel: boolean
) {
  return (
    !!esperado &&
    mesmaConversa(c, esperado) &&
    acoesPermitidas(c, usuario, papel, disponivel).includes('transferir')
  );
}

export function ultimaEntrada(mensagens: Mensagem[]) {
  return (
    mensagensOrdenadas([mensagens])
      .filter((m) => m.direcao === 'entrada')
      .at(-1)?.id ?? null
  );
}

export function sugestaoAtual(
  c: Conversa,
  mensagens: Mensagem[],
  origem: number,
  responsavel: number | null,
  conversaId = c.id
) {
  return (
    c.id === conversaId &&
    c.estado === 'aberta' &&
    !c.bloqueio &&
    c.responsavelId === responsavel &&
    ultimaEntrada(mensagens) === origem
  );
}

export function podeGerarSugestao(
  podeEnviar: boolean,
  origem: number | null,
  gerando: boolean,
  temPrevia: boolean
) {
  return podeEnviar && origem !== null && !gerando && !temPrevia;
}

export function inserirTexto(atual: string, novo: string) {
  return atual.trim() ? atual + '\n' + novo : novo;
}

export type Envio = { texto: string; chave: string };
export function prepararEnvio(
  texto: string,
  anterior: Envio | null,
  criarChave: () => string
): Envio {
  const conteudo = texto.trim();
  if (!conteudo || [...conteudo].length > 4096)
    throw new Error('Informe uma mensagem de até 4.096 caracteres.');
  return anterior?.texto === conteudo ? anterior : { texto: conteudo, chave: criarChave() };
}

export const bloqueios: Record<NonNullable<Conversa['bloqueio']>, string> = {
  encerrada: 'Conversa encerrada. Reabra para responder.',
  desconectado: 'Canal desconectado. Peça ao proprietário para verificar a conexão.',
  contato_alterado: 'O contato foi alterado. Este histórico está disponível somente para leitura.',
  opt_out: 'O aluno solicitou a saída das mensagens. O envio está bloqueado.',
  janela:
    'A janela de 24 horas desde a última entrada terminou. Aguarde uma nova mensagem do aluno.',
};
