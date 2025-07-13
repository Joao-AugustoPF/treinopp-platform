import type { ApiResponse } from 'src/types/api';

import useSWR from 'swr';

import { fetcher, endpoints } from 'src/lib/axios';

import type { IAvaliacao } from '../types/avaliacao';

type AvaliacaoByAlunoParams = {
  alunoId: string;
  tenantId: string;
};

export const useListAvaliacoesByAluno = ({ alunoId, tenantId }: AvaliacaoByAlunoParams) => {
  const { data, isLoading, error, mutate, ...rest } = useSWR<ApiResponse<IAvaliacao, 'avaliacoes'>>(
    alunoId && tenantId ? [endpoints.avaliacao.list, { params: { alunoId, tenantId } }] : null,
    fetcher,
    { keepPreviousData: true }
  );

  return {
    avaliacoes: data?.avaliacoes ?? [],
    isLoading,
    error,
    total: data?.total ?? 0,
    mutate,
    ...rest,
  };
};
