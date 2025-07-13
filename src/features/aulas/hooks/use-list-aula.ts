import type { ApiResponse, PaginationParams } from 'src/types/api';

import useSWR from 'swr';

import { fetcher, endpoints } from 'src/lib/axios';

import type { IAula } from '../types';
import type { IAulaTableFilters } from './use-aula-filters';

type AulaListParams = PaginationParams &
  IAulaTableFilters & {
    tenantId: string;
  };

export const useListAula = (params: AulaListParams) => {
  const { page = 1, limit = 10, search = '', tipoAula = '', status = '', tenantId = '' } = params;

  // Converte arrays para string se necessário
  const tipoAulaParam = Array.isArray(tipoAula)
    ? tipoAula.filter((t) => t && t !== 'null' && t.trim() !== '').join(',')
    : tipoAula;
  const statusParam = Array.isArray(status)
    ? status.filter((s) => s && s !== 'null' && s.trim() !== '').join(',')
    : status;

  const { data, isLoading, error, mutate, ...rest } = useSWR<ApiResponse<IAula, 'aulas'>>(
    [
      endpoints.aula.list,
      {
        params: {
          page,
          limit,
          search,
          tipoAula: tipoAulaParam,
          status: statusParam,
          tenantId,
        },
      },
    ],
    fetcher,
    {
      keepPreviousData: true,
    }
  );

  return {
    aulas: data?.aulas ?? [],
    isLoading,
    error,
    total: data?.total ?? 0,
    mutate,
    ...rest,
  };
};
