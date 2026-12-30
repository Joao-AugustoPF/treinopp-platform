'use client';

import type { Api } from 'src/lib/treinopp';
import type { Selection } from 'src/auth/session';

import useSWR, { useSWRConfig } from 'swr';
import { useState, useEffect, useCallback } from 'react';

import { buscarMidia } from 'src/lib/arquivos';
import { request, ApiError, academyPath } from 'src/lib/treinopp';

import { perfilKey, fotoPerfilKey } from './perfil-identidade';

export function usePerfilDaConta(selection: Selection | null) {
  const key = perfilKey(selection);
  const { mutate } = useSWRConfig();
  const result = useSWR<Api['Perfil'], Error, ReturnType<typeof perfilKey>>(
    key,
    async ([, accountId, academyId]) => {
      const perfil = await request<Api['Perfil']>(academyPath(academyId, '/perfil'));
      if (perfil.usuarioId !== accountId) {
        throw new ApiError(502, 'resposta_invalida', 'O perfil retornou dados inválidos.');
      }
      return perfil;
    }
  );
  const atualizar = useCallback(
    (perfil: Api['Perfil']) => {
      if (key && perfil.usuarioId === key[1]) void mutate(key, perfil, { revalidate: true });
    },
    [key, mutate]
  );
  return {
    id: selection?.academyId,
    data: result.data,
    error: result.error,
    loading: result.isLoading,
    reload: result.mutate,
    atualizar,
  };
}

// Links privados ficam apenas na memória e são renovados antes dos cinco minutos.
const fotoDuracao = 4 * 60 * 1000;

export function useFotoPerfil(selection: Selection | null, arquivoId: number | null | undefined) {
  const key = fotoPerfilKey(selection, arquivoId);
  const academiaId = selection?.academyId;
  const [foto, setFoto] = useState<{
    key: string;
    url?: string;
    expiresAt?: number;
    error?: unknown;
  } | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    setFoto(null);
    if (!key || !academiaId || !arquivoId) return undefined;
    const controller = new AbortController();
    let timer: number | undefined;
    const expiresAt = Date.now() + fotoDuracao;
    buscarMidia(academiaId, arquivoId, controller.signal).then(
      (url) => {
        if (controller.signal.aborted) return;
        setFoto({ key, url, expiresAt });
        timer = window.setTimeout(
          () => {
            setFoto(null);
            setRevision((value) => value + 1);
          },
          Math.max(0, expiresAt - Date.now())
        );
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setFoto({ key, error });
      }
    );
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [academiaId, arquivoId, key, revision]);

  const current = foto?.key === key ? foto : null;
  return {
    url: current?.expiresAt && current.expiresAt > Date.now() ? current.url : undefined,
    error: current?.error,
    reload: () => setRevision((value) => value + 1),
  };
}
