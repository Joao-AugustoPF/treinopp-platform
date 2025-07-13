import type { ITreinador } from 'src/features/treinadores/treinador/types';

import useSWR from 'swr';

import { fetcher, endpoints } from 'src/lib/axios';
import { ApiResponse } from 'src/types/api';

export const useListTreinadores = (filters?: Record<string, any>) => {
  const { data, isLoading, error } = useSWR<ApiResponse<ITreinador, 'treinadores'>, Error>(
    [endpoints.treinador.list, { params: filters }],
    fetcher,
    { keepPreviousData: true }
  );

  return {
    treinadores: data?.treinadores ?? [],
    isLoading,
    error,
  };
};
