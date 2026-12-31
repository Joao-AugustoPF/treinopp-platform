export function decimalCentavos(texto: string): number | null {
  const limpo = texto.trim().replace(/^R\$\s*/, '');
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(limpo)) return null;
  const [inteiros, decimais = ''] = limpo.replace(/\./g, '').split(',');
  const valor = Number(inteiros + decimais.padEnd(2, '0'));
  return Number.isSafeInteger(valor) && valor >= 0 ? valor : null;
}

export function reaisDigitados(centavos: number): string {
  return Math.floor(centavos / 100).toString() + ',' + String(centavos % 100).padStart(2, '0');
}

export function inteiroPositivo(texto: string): number | null {
  if (!/^\d+$/.test(texto)) return null;
  const valor = Number(texto);
  return Number.isSafeInteger(valor) && valor > 0 ? valor : null;
}

export function opcoesPessoasLoja(
  equipe: { usuarioId: number; nome?: string; papeis: string[] }[],
  treinadores: { id: number; nome: string; status: string }[],
  tipo: 'vendedor' | 'treinador'
) {
  if (tipo === 'treinador') {
    return treinadores.filter((t) => t.status === 'ativo').map((t) => ({ id: t.id, nome: t.nome }));
  }
  return equipe
    .filter((p) => p.papeis.includes('admin') || p.papeis.includes('recepcao'))
    .map((p) => ({ id: p.usuarioId, nome: p.nome || 'Vendedor #' + p.usuarioId }));
}

export function percentualAtribuivel(
  vendedor: string,
  treinador: string,
  pontos: { vendedorPontos: number; treinadorPontos: number } | undefined
) {
  return (
    !!pontos &&
    (!!vendedor || !!treinador) &&
    (!vendedor || pontos.vendedorPontos > 0) &&
    (!treinador || pontos.treinadorPontos > 0)
  );
}

export function periodoLojaValido(
  inicio: string,
  fim: string,
  inicioInvalido: boolean,
  fimInvalido: boolean
) {
  return !inicioInvalido && !fimInvalido && (!inicio || !fim || inicio <= fim);
}

export function moedaLoja(centavos: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    centavos / 100
  );
}

export function dataLoja(data: string, fuso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: fuso,
    }).format(new Date(data));
  } catch {
    return 'Data indisponível';
  }
}

export function consultaComissoes(filtros: {
  page: number;
  pessoaTipo: string;
  pessoaId: string;
  status: string;
  inicio: string;
  fim: string;
}) {
  const params = new URLSearchParams({ page: String(filtros.page), pageSize: '10' });
  for (const campo of ['pessoaTipo', 'pessoaId', 'status', 'inicio', 'fim'] as const) {
    if (filtros[campo]) params.set(campo, filtros[campo]);
  }
  return params.toString();
}

export type FiltroProduto = 'todos' | 'disponiveis' | 'esgotados';

export function filtrarProdutos<T extends { nome: string; saldo: number }>(
  produtos: T[],
  busca: string,
  filtro: FiltroProduto
) {
  const normalizar = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  const termo = normalizar(busca);
  const encontrados = termo ? produtos.filter((p) => normalizar(p.nome).includes(termo)) : produtos;
  const comSaldo = encontrados.filter((p) => p.saldo > 0);
  const semSaldo = encontrados.filter((p) => p.saldo === 0);
  const grupos = { todos: encontrados, disponiveis: comSaldo, esgotados: semSaldo };
  return {
    itens: grupos[filtro],
    todos: encontrados.length,
    disponiveis: comSaldo.length,
    esgotados: semSaldo.length,
  };
}

export function saldoAposAjuste(saldo: number, valor: string, entrada: boolean) {
  const quantidade = inteiroPositivo(valor);
  if (!quantidade || quantidade > 1000000000) return null;
  const proximo = saldo + (entrada ? quantidade : -quantidade);
  return proximo >= 0 && proximo <= 1000000000 ? proximo : null;
}

export function subtotalVenda(
  produto: { saldo: number; precoCentavos: number } | undefined,
  valor: string
) {
  const quantidade = inteiroPositivo(valor);
  if (!produto || !quantidade || quantidade > 1000000 || quantidade > produto.saldo) return null;
  return produto.precoCentavos * quantidade;
}
