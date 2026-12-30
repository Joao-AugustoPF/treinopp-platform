import { z } from 'zod';

import type { Api } from '../../lib/treinopp';
import type { FormPlano, PlanoGrade } from './types/plan';

const planoApi = z.object({
  id: z.number().int().positive().safe(),
  nome: z.string().min(1).max(160),
  valorCentavos: z.number().int().positive().safe(),
  duracaoMeses: z.number().int().min(1).max(1200),
  condicoes: z.string().max(2000),
  ativo: z.boolean(),
});

export function planoParaGrade(dados: unknown): PlanoGrade {
  const resultado = planoApi.safeParse(dados);
  if (!resultado.success) throw new Error('A API retornou dados de plano inválidos.');
  const p: Api['Plano'] = resultado.data;
  return {
    Id: String(p.id),
    Nome: p.nome,
    Valor: p.valorCentavos / 100,
    Duracao: p.duracaoMeses,
    Ativo: p.ativo,
    Condicoes: p.condicoes,
  };
}

export function dadosPlano(p: FormPlano): Api['AtualizarPlano'] {
  if (
    !p.Nome.trim() ||
    p.Nome.trim().length > 160 ||
    !Number.isSafeInteger(p.Duracao) ||
    p.Duracao < 1 ||
    p.Duracao > 1200 ||
    typeof p.Ativo !== 'boolean' ||
    typeof p.Condicoes !== 'string' ||
    p.Condicoes.trim().length > 2000
  )
    throw new Error('Dados do plano inválidos.');
  return {
    nome: p.Nome.trim(),
    valorCentavos: centavosDeReais(p.Valor),
    duracaoMeses: p.Duracao,
    ativo: p.Ativo,
    condicoes: p.Condicoes.trim(),
  };
}

export function operacaoPlano(id?: string): { recurso: string; method: 'POST' | 'PUT' } {
  if (id !== undefined && (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))))
    throw new Error('Plano inválido.');
  return id === undefined
    ? { recurso: '/planos', method: 'POST' }
    : { recurso: '/planos/' + id, method: 'PUT' };
}

export function podeGerenciarPlanos(papel: string | undefined) {
  return papel === 'OWNER';
}

export function centavosDeReais(valor: number) {
  if (!Number.isFinite(valor) || valor <= 0) throw new Error('Informe um valor positivo.');
  const centavos = Math.round(valor * 100);
  if (
    centavos < 1 ||
    !Number.isSafeInteger(centavos) ||
    Math.abs(valor * 100 - centavos) > 0.000001
  )
    throw new Error('Informe no máximo duas casas decimais.');
  return centavos;
}

export function competenciaValida(valor: string) {
  return /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(valor) && !valor.startsWith('0000');
}

export function formatarDataCivil(valor: string) {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  return partes ? partes[3] + '/' + partes[2] + '/' + partes[1] : '';
}

export function formatarCompetencia(valor: string) {
  if (!competenciaValida(valor)) return '';
  return valor.slice(5, 7) + '/' + valor.slice(0, 4);
}

export function duracaoEmMeses(meses: number) {
  return meses + (meses === 1 ? ' mês' : ' meses');
}

export function dataCivilNoFuso(instante: Date, fuso: string) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: fuso,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instante);
  const parte = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)?.value;
  return [parte('year'), parte('month'), parte('day')].join('-');
}

export function formatarInstanteNoFuso(instante: string, fuso: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: fuso,
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(instante));
}

type PlanoOrdenavel = { Nome: string; Valor: number; Duracao: number };

export function ordenarEPaginarPlanos<T extends PlanoOrdenavel>(
  planos: T[],
  campo: string,
  direcao: 'asc' | 'desc',
  pagina: number,
  limite: number
) {
  const sinal = direcao === 'desc' ? -1 : 1;
  const ordenados = [...planos].sort(
    (a, b) =>
      sinal *
      (campo === 'Valor'
        ? a.Valor - b.Valor
        : campo === 'Duracao'
          ? a.Duracao - b.Duracao
          : a.Nome.localeCompare(b.Nome, 'pt-BR'))
  );
  return ordenados.slice(pagina * limite, (pagina + 1) * limite);
}

export function destinoMercadoPago(valor: string, tipo: 'oauth' | 'checkout') {
  try {
    const url = new URL(valor);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash)
      return null;
    if (tipo === 'oauth')
      return url.hostname === 'auth.mercadopago.com' && url.pathname === '/authorization'
        ? url.href
        : null;
    const hosts = [
      'www.mercadopago.com.br',
      'www.mercadopago.com',
      'sandbox.mercadopago.com.br',
      'sandbox.mercadopago.com',
    ];
    const id = url.searchParams.get('pref_id');
    return hosts.includes(url.hostname) &&
      (url.pathname.startsWith('/checkout/') || url.pathname.startsWith('/mlb/checkout/')) &&
      !!id &&
      /^[a-zA-Z0-9_-]{1,200}$/.test(id) &&
      url.searchParams.getAll('pref_id').length === 1
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function podeBaixar(status: string) {
  return status === 'pendente' || status === 'atrasado';
}

export function checkoutDisponivel(id: number, mensalidades: { id: number; status: string }[]) {
  return mensalidades.some((m) => m.id === id && podeBaixar(m.status));
}

export function chaveAlunoDaAcademia(chave: unknown, academia: string) {
  return (
    Array.isArray(chave) &&
    (chave[0] === 'alunos' || chave[0] === 'aluno') &&
    String(chave[2]) === academia
  );
}

export function chavePlanoDaAcademia(chave: unknown, academia: string) {
  return (
    Array.isArray(chave) &&
    (chave[0] === 'planos' || chave[0] === 'planos-assinatura') &&
    chave[1] === academia
  );
}

export function podeEstornar(
  origem: string,
  estornadoEm: string | null | undefined,
  papel: string
) {
  return papel === 'OWNER' && origem === 'manual' && !estornadoEm;
}
