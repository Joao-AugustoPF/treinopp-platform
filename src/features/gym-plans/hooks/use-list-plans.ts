import type { ApiResponse } from 'src/types/api';

import useSWR from 'swr';

import { fetcher, endpoints } from 'src/lib/axios';

import type { IPlan } from '../types/plan';

export interface ListPlansParams {
  page: number;
  limit: number;
  search?: string;
  duracao?: string[] | null;
  tenantId: string;
}

export const useListPlans = (params: ListPlansParams) => {
  const { page = 0, limit = 10, search = '', duracao = null, tenantId } = params;

  // Filtrar apenas parâmetros que têm valor
  const queryParams: Record<string, any> = { page, limit };

  if (search) queryParams.search = search;
  if (duracao && duracao.length > 0) {
    // Converte array para string separada por vírgulas
    queryParams.duracao = duracao.join(',');
  }
  if (tenantId) queryParams.tenantId = tenantId;

  const { data, error, isLoading, mutate, isValidating, ...rest } = useSWR<
    ApiResponse<IPlan, 'plans'>,
    Error
  >([endpoints.plans.list, { params: queryParams }], fetcher, { keepPreviousData: true });

  return {
    plans: data?.plans ?? [],
    isLoading,
    isValidating,
    error,
    total: data?.total ?? 0,
    mutate,
    ...rest,
  };
};
