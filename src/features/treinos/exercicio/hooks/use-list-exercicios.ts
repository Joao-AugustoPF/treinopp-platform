import type { ApiResponse, PaginationParams } from 'src/types/api';

import useSWR from 'swr';

import { fetcher, endpoints } from 'src/lib/axios';

import type { IExercise } from '../types/exercicio';

type ExercicioListParams = PaginationParams & {
  tenantId: string;
  search?: string;
};

export const useListExercicios = (params: ExercicioListParams) => {
  const { page = 1, limit = 50, search = '', tenantId } = params;

  const { data, isLoading, error, mutate, ...rest } = useSWR<ApiResponse<IExercise, 'exercicios'>>(
    [endpoints.exercicio.list, { params: { page, limit, search, tenantId } }],
    fetcher,
    { keepPreviousData: true }
  );

  return {
    exercicios: data?.exercicios ?? [],
    isLoading,
    error,
    total: data?.total ?? 0,
    mutate,
    ...rest,
  };
};
