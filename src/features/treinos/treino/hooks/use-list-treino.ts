import type { ApiResponse, PaginationParams } from 'src/types/api';

import useSWR from 'swr';

import { fetcher, endpoints } from 'src/lib/axios';

import type { ITreino, ITreinoTableFilters } from '../types';

type TreinoListParams = PaginationParams &
  ITreinoTableFilters & {
    tenantId: string;
    memberProfileId?: string;
  };

export const useListTreinos = (params: TreinoListParams) => {
  const {
    page = 1,
    limit = 10,
    search = '',
    plan = null,
    aluno = null,
    tenantId,
    memberProfileId,
  } = params;

  // Converte arrays para string se necessário
  const planParam = Array.isArray(plan)
    ? plan.filter((p) => p && p !== 'null' && p.trim() !== '').join(',')
    : plan;
  const alunoParam = Array.isArray(aluno)
    ? aluno.filter((a) => a && a !== 'null' && a.trim() !== '').join(',')
    : aluno;

  const { data, isLoading, error, mutate, ...rest } = useSWR<ApiResponse<ITreino, 'treinos'>>(
    [
      endpoints.treino.list,
      {
        params: {
          page,
          limit,
          search,
          // plan: planParam,
          // aluno: alunoParam,
          tenantId,
          memberProfileId,
        },
      },
    ],
    fetcher,
    { keepPreviousData: true }
  );

  console.log('data: ', data);

  return {
    treinos: data?.treinos ?? [],
    isLoading,
    error,
    total: data?.total ?? 0,
    mutate,
    ...rest,
  };
};
