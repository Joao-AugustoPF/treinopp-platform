'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { request, type Api, type Page, academyPath } from 'src/lib/treinopp';

import { useAuthContext } from 'src/auth/hooks';

export function useComunidade() {
  const { selection } = useAuthContext();
  const academiaId = selection?.academyId;
  const chave = ['comunidade', selection?.accountId, academiaId, selection?.role] as const;
  return { selection, academiaId, chave };
}

export function useFeed(pagina: number) {
  const { academiaId, chave } = useComunidade();
  return useQuery({
    queryKey: [...chave, pagina],
    queryFn: ({ signal }) => {
      if (!academiaId) throw new Error('Selecione uma academia.');
      return request<Page<Api['Publicacao']>>(
        academyPath(academiaId, '/comunidade/publicacoes') + '?page=' + pagina + '&pageSize=10',
        { signal }
      );
    },
    enabled: !!academiaId,
    refetchOnWindowFocus: 'always',
    retry: false,
  });
}

export function useAcaoPublicacao() {
  const { academiaId, chave } = useComunidade();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      method,
      body,
      curtida,
    }: {
      id?: number;
      method: 'POST' | 'PATCH' | 'DELETE' | 'PUT';
      body?: Api['NovaPublicacao'] | Api['EdicaoPublicacao'];
      curtida?: boolean;
    }) => {
      if (!academiaId) throw new Error('Selecione uma academia.');
      const caminho =
        '/comunidade/publicacoes' + (id ? '/' + id : '') + (curtida ? '/curtida' : '');
      return request<Api['Publicacao'] | undefined>(academyPath(academiaId, caminho), {
        method,
        body,
      });
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: chave });
    },
  });
}
