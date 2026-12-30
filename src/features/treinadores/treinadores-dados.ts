'use client';

import type { Api } from 'src/lib/treinopp';

import useSWR, { useSWRConfig } from 'swr';

import { pages, request, academyPath } from 'src/lib/treinopp';

import { useAuthContext } from 'src/auth/hooks';

import { chaveTreinadoresDoEscopo, identificadorTreinadorValido } from './treinadores-regras';

export function useEscopoTreinadores() {
  const { user, membership } = useAuthContext();
  const academia = user?.profile.tenantId || '';
  const papel = user?.profile.role;
  const conta = user?.id;
  const treinadorId = membership?.treinadorId;
  return { academia, papel, conta, treinadorId: treinadorId ?? undefined };
}

export function useDadosTreinadores<T>(caminho: string | null) {
  const { academia, papel, conta } = useEscopoTreinadores();
  const key =
    academia && papel && conta && caminho !== null
      ? (['treinadores', conta, academia, papel, academyPath(academia, caminho)] as const)
      : null;
  return useSWR<T, Error, typeof key>(key, ([, , , , url]) => request<T>(url), {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });
}

export function useFusoTreinadores() {
  return useDadosTreinadores<Api['Academia']>('');
}

export function usePaginasTreinadores<T>(caminho: string | null) {
  const { academia, papel, conta } = useEscopoTreinadores();
  const key =
    academia && papel && conta && caminho !== null
      ? ([
          'treinadores',
          conta,
          academia,
          papel,
          'paginas',
          academyPath(academia, caminho),
        ] as const)
      : null;
  return useSWR<T[], Error, typeof key>(key, ([, , , , , url]) => pages<T>(url), {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });
}

export function useAcaoTreinadores() {
  const { academia, papel, conta } = useEscopoTreinadores();
  const { mutate } = useSWRConfig();
  return async <T>(caminho: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown) => {
    if (!academia || !papel || !conta) throw new Error('Selecione uma academia.');
    const resultado = await request<T>(academyPath(academia, caminho), { method, body });
    // Revalida os consumidores ativos sem apagar os dados dos componentes pais.
    await mutate((key: unknown) => chaveTreinadoresDoEscopo(key, conta, academia, papel));
    return resultado;
  };
}

export function caminhoTreinador(id: string | number) {
  if (!identificadorTreinadorValido(id)) throw new Error('Treinador inválido.');
  return '/treinadores/' + id;
}

export function caminhoAlunoTreinador(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Aluno inválido.');
  return '/alunos/' + id;
}

export function consultaPeriodo(inicio: string, fim: string) {
  return new URLSearchParams({ inicio, fim }).toString();
}
