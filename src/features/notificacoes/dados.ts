'use client';

import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  request,
  ApiError,
  type Api,
  type Page,
  academyPath,
  type RequestOptions,
} from 'src/lib/treinopp';

import { useAuthContext } from 'src/auth/hooks';

import { consultaAvisos, type CaixaAvisos, buscarPaginaAvisos } from './regras';

export function useComunicacao() {
  const { selection } = useAuthContext();
  const academiaId = selection?.academyId;
  const chave = ['comunicacao', selection?.accountId, academiaId, selection?.role] as const;
  return { academiaId, chave };
}

function useRevalidarAba(
  refetch: (options?: { cancelRefetch?: boolean }) => Promise<unknown>,
  ativo: boolean
) {
  useEffect(() => {
    if (!ativo) return undefined;
    const atualizar = () => {
      if (document.visibilityState === 'visible') void refetch({ cancelRefetch: false });
    };
    window.addEventListener('focus', atualizar);
    document.addEventListener('visibilitychange', atualizar);
    return () => {
      window.removeEventListener('focus', atualizar);
      document.removeEventListener('visibilitychange', atualizar);
    };
  }, [ativo, refetch]);
}

export function useCaixaAvisos() {
  return usePaginaAvisos(0, 10, '', '');
}

export function usePaginaAvisos(
  pagina: number,
  tamanho: number,
  busca: string,
  tipo: string,
  lida?: boolean,
  ativo = true
) {
  const { academiaId, chave } = useComunicacao();
  const lista = useQuery({
    queryKey: [...chave, 'avisos', pagina, tamanho, busca, tipo, lida],
    queryFn: ({ signal }) => {
      if (!academiaId) throw new Error('Selecione uma academia.');
      return buscarPaginaAvisos(
        (consulta) =>
          request<CaixaAvisos>(academyPath(academiaId, '/notificacoes') + consulta, { signal }),
        pagina,
        tamanho,
        busca,
        tipo,
        lida
      );
    },
    enabled: !!academiaId && ativo,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    retry: false,
  });
  useRevalidarAba(lista.refetch, !!academiaId && ativo);
  return lista;
}

export function useHistoricoComunicados(pagina: number, tamanho: number, ativo: boolean) {
  const { academiaId, chave } = useComunicacao();
  return useQuery({
    queryKey: [...chave, 'comunicados', pagina, tamanho],
    queryFn: ({ signal }) => {
      if (!academiaId) throw new Error('Selecione uma academia.');
      return request<Page<Api['Comunicado']>>(
        academyPath(academiaId, '/comunicados') + consultaAvisos(pagina, tamanho),
        { signal }
      );
    },
    enabled: !!academiaId && ativo,
    retry: false,
  });
}

export function useAcaoAvisos() {
  const { academiaId, chave } = useComunicacao();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ caminho, ...opcoes }: RequestOptions & { caminho: string }) => {
      if (!academiaId) throw new Error('Selecione uma academia.');
      return request<unknown>(academyPath(academiaId, caminho), opcoes);
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: chave });
    },
    onError: (error) => {
      if (error instanceof ApiError && [404, 409].includes(error.status))
        void client.invalidateQueries({ queryKey: chave });
    },
  });
}
