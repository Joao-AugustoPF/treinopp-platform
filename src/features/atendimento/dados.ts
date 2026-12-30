'use client';

import useSWR from 'swr';
import useSWRInfinite from 'swr/infinite';

import { pages, request, type Api, academyPath } from 'src/lib/treinopp';

import { type Filtros, temFiltroLocal, consultaConversas } from './regras';

export function caminhoWhatsApp(academia: number, trecho = '') {
  return academyPath(academia, '/whatsapp' + trecho);
}

export function useCaixa(escopo: string, academia: number, filtros: Filtros, pagina: number) {
  const local = temFiltroLocal(filtros);
  const params = new URLSearchParams(consultaConversas(filtros, pagina, 20));
  if (local) {
    params.delete('page');
    params.delete('pageSize');
  }
  const caminho = caminhoWhatsApp(academia, '/conversas') + '?' + params;
  return useSWR(
    [escopo, caminho, local ? 'todas' : 'pagina'],
    async ([, url, modo]: [string, string, string]) => {
      const consultaIniciadaEm = performance.now();
      const resultado =
        modo === 'todas'
          ? await pages<Api['ConversaAtendimentoWhatsApp']>(url).then((items) => ({
              items,
              total: items.length,
            }))
          : await request<Api['PaginaConversasWhatsApp']>(url);
      return { ...resultado, consultaIniciadaEm };
    },
    { refreshInterval: 20000, refreshWhenHidden: false, refreshWhenOffline: false }
  );
}

export function useEquipe(escopo: string, academia: number) {
  return useSWR(
    [escopo, caminhoWhatsApp(academia, '/equipe')],
    ([, url]: [string, string]) => request<Api['EquipeAtendimentoWhatsApp']>(url),
    { refreshInterval: 30000, refreshWhenHidden: false }
  );
}

export function useRespostas(escopo: string, academia: number, aberto: boolean) {
  return useSWR(
    aberto ? [escopo, caminhoWhatsApp(academia, '/respostas-rapidas')] : null,
    ([, url]: [string, string]) => request<Api['ColecaoRespostasRapidas']>(url)
  );
}

export function useBuscaAlunos(escopo: string, academia: number, termo: string) {
  const params = new URLSearchParams({ q: termo, page: '0', pageSize: '10' });
  return useSWR(
    termo.length >= 2 ? [escopo, academyPath(academia, '/alunos') + '?' + params] : null,
    ([, url]: [string, string]) => request<{ items: Api['Aluno'][]; total: number }>(url)
  );
}

export function useConversa(escopo: string, academia: number, id: number) {
  const base = caminhoWhatsApp(academia, '/conversas/' + id);
  return useSWRInfinite(
    (index: number, anterior: Api['DetalheConversaWhatsApp'] | null) => {
      if (anterior && index * 30 >= anterior.mensagens.total) return null;
      return [escopo, base + '?page=' + index + '&pageSize=30'] as const;
    },
    ([, url]) => request<Api['DetalheConversaWhatsApp']>(url),
    {
      refreshInterval: 15000,
      refreshWhenHidden: false,
      refreshWhenOffline: false,
      revalidateAll: true,
    }
  );
}
