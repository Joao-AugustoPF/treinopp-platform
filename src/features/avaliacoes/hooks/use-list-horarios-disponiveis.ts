import type { ApiResponse, PaginationParams } from 'src/types/api';

import useSWR from 'swr';

import { fetcher, endpoints } from 'src/lib/axios';

type HorariosDisponiveisParams = PaginationParams & {
  tenantId: string;
  treinadorId: string;
};

export const useListHorariosDisponiveis = (params: HorariosDisponiveisParams) => {
  const { page = 1, limit = 10, treinadorId, tenantId } = params;

  const { data, isLoading, error, mutate, ...rest } = useSWR<ApiResponse<any, 'slots'>>(
    [endpoints.treinador.avaliacoesSlots(treinadorId), { params: { page, limit, tenantId } }],
    fetcher,
    { keepPreviousData: false }
  );

  return {
    slots: data?.slots ?? [],
    isLoading,
    error,
    total: data?.total ?? 0,
    mutate,
    ...rest,
  };
};
