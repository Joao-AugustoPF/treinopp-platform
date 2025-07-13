import type { ApiResponse, PaginationParams } from 'src/types/api';

import useSWR from 'swr';

import { fetcher, endpoints } from 'src/lib/axios';

import type { IAvaliacao, IAvaliacaoTableFilters } from '../types';

type AvaliacaoListParams = PaginationParams &
  IAvaliacaoTableFilters & {
    tenantId: string;
  };

export const useListAvaliacoes = (params: AvaliacaoListParams) => {
  const {
    page = 1,
    limit = 10,
    search = '',
    status = null,
    dataInicio = null,
    dataFim = null,
    treinadorId = null,
    tenantId,
  } = params;

  // Converte arrays para string se necessário
  const statusParam = Array.isArray(status) ? status.filter((s) => s).join(',') : status || '';

  const { data, isLoading, error, mutate, ...rest } = useSWR<ApiResponse<IAvaliacao, 'avaliacoes'>>(
    [
      endpoints.avaliacao.list,
      {
        params: {
          page,
          limit,
          search,
          status: statusParam,
          dataInicio,
          dataFim,
          treinadorId,
          tenantId,
        },
      },
    ],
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
