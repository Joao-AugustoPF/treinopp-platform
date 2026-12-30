'use client';

import useSWR from 'swr';

import { request, type Api, academyPath } from 'src/lib/treinopp';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import { paraPainel } from '../alunos-dados';

export function useAlunoById(id: string) {
  const { selection, account, membership } = useAuthContext();
  const academia = academiaDoVinculo(selection, account, membership);
  const { data, isLoading, error, mutate } = useSWR(
    academia && account && selection && /^[1-9]\d*$/.test(id)
      ? ['aluno', account.id, academia, selection.role, id]
      : null,
    async () => paraPainel(await request<Api['Aluno']>(academyPath(academia!, '/alunos/' + id)))
  );
  return { aluno: data ?? null, isLoading, error, mutate };
}
