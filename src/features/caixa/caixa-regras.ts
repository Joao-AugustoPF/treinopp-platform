import type { Api } from '../../lib/treinopp';

export const situacoesNotas = {
  pendente: 'Pendente',
  dados_pendentes: 'Dados pendentes',
  enviando: 'Em envio',
  incerta: 'Resultado incerto',
  rejeitada: 'Rejeitada',
  emitida: 'Emitida',
  bloqueada: 'Bloqueada',
} satisfies Record<Api['NotaFiscal']['situacao'], string>;

export type SituacaoNota = keyof typeof situacoesNotas;
export const tamanhoPagina = 10;

export function moeda(centavos: number) {
  if (!Number.isSafeInteger(centavos)) throw new Error('Valor inválido.');
  const absoluto = BigInt(Math.abs(centavos));
  const inteiro = absoluto / 100n;
  const valor = centavos < 0 ? (inteiro === 0n ? -0 : -inteiro) : inteiro;
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
    .formatToParts(valor)
    .map((parte) =>
      parte.type === 'fraction' ? String(absoluto % 100n).padStart(2, '0') : parte.value
    )
    .join('');
}

export function centavosDeTexto(texto: string) {
  const partes = /^(\d+)(?:[,.](\d{1,2}))?$/.exec(texto.trim());
  if (!partes) throw new Error('Informe um valor com até duas casas decimais.');
  const centavos = BigInt(partes[1]) * 100n + BigInt((partes[2] || '').padEnd(2, '0'));
  if (centavos < 1n || centavos > BigInt(Number.MAX_SAFE_INTEGER))
    throw new Error('Informe um valor positivo válido.');
  return Number(centavos);
}

export function dataCivilValida(data: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data.startsWith('0000')) return false;
  const instante = new Date(data + 'T00:00:00Z');
  return Number.isFinite(instante.getTime()) && instante.toISOString().slice(0, 10) === data;
}

export function dadosDespesa(
  data: string,
  categoria: string,
  descricao: string,
  valor: string
): Api['DespesaEntrada'] {
  if (!dataCivilValida(data)) throw new Error('Informe uma data válida.');
  if (
    !categoria.trim() ||
    Array.from(categoria.trim()).length > 100 ||
    !descricao.trim() ||
    Array.from(descricao.trim()).length > 500 ||
    /\0/.test(categoria + descricao)
  )
    throw new Error('Informe categoria e descrição válidas.');
  return {
    data,
    categoria: categoria.trim(),
    descricao: descricao.trim(),
    valorCentavos: centavosDeTexto(valor),
  };
}

export function consultaPagina(pagina: number, situacao?: SituacaoNota | '') {
  if (!Number.isSafeInteger(pagina) || pagina < 0) throw new Error('Página inválida.');
  if (situacao && !Object.hasOwn(situacoesNotas, situacao)) throw new Error('Situação inválida.');
  const params = new URLSearchParams({ page: String(pagina), pageSize: String(tamanhoPagina) });
  if (situacao) params.set('situacao', situacao);
  return params.toString();
}

export function consultaMes(mes: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes) || mes.startsWith('0000'))
    throw new Error('Informe um mês válido.');
  return 'mes=' + mes;
}

export function acaoNota(nota: Pick<Api['NotaFiscal'], 'situacao' | 'precisaRevisao'>) {
  if (nota.precisaRevisao) return null;
  if (nota.situacao === 'emitida' || nota.situacao === 'bloqueada') return null;
  return nota.situacao === 'incerta' || nota.situacao === 'enviando' ? 'Consultar' : 'Retomar';
}

export function podeIniciarRecorrencia(situacao: Api['RecorrenciaMercadoPago']['situacao']) {
  return situacao === 'inativa' || situacao === 'cancelada';
}

export function urlAutorizacao(valor: string) {
  try {
    const url = new URL(valor);
    const hosts = [
      'www.mercadopago.com.br',
      'www.mercadopago.com',
      'sandbox.mercadopago.com.br',
      'sandbox.mercadopago.com',
    ];
    const id = url.searchParams.get('preapproval_id');
    return /^https:\/\/(?:www|sandbox)\.mercadopago\.com(?:\.br)?\//i.test(valor) &&
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.hash &&
      hosts.includes(url.hostname) &&
      url.pathname === '/subscriptions/checkout' &&
      Array.from(url.searchParams.keys()).length === 1 &&
      !!id &&
      /^[A-Za-z0-9_-]{1,200}$/.test(id)
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export class TentativaDespesa {
  private anterior?: { conteudo: string; chave: string };

  chave(dados: Api['DespesaEntrada'], gerar: () => string) {
    const conteudo = JSON.stringify(dados);
    if (this.anterior?.conteudo !== conteudo) this.anterior = { conteudo, chave: gerar() };
    return this.anterior.chave;
  }

  concluir() {
    this.anterior = undefined;
  }
}
