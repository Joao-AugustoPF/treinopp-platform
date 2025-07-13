import type { ApiResponse, PaginationParams } from 'src/types/api';

import useSWR from 'swr';

import { fetcher, endpoints } from 'src/lib/axios';

import type { IEquipamento, IEquipamentoTableFilters } from '../types';

type EquipamentoListParams = PaginationParams &
  IEquipamentoTableFilters & {
    tenantId: string;
  };

export const useListEquipamentos = (params: EquipamentoListParams) => {
  const {
    page = 1,
    limit = 10,
    search = '',
    category = null,
    muscleGroup = null,
    tenantId = '',
  } = params;

  // Converte arrays para string se necessário
  const categoryParam = Array.isArray(category)
    ? category.filter((c) => c && c !== 'null' && c.trim() !== '').join(',')
    : category;
  const muscleGroupParam = Array.isArray(muscleGroup)
    ? muscleGroup.filter((m) => m && m !== 'null' && m.trim() !== '').join(',')
    : muscleGroup;

  const { data, isLoading, error, mutate, ...rest } = useSWR<
    ApiResponse<IEquipamento, 'equipamentos'>
  >(
    [
      endpoints.equipamento.list,
      {
        params: {
          page,
          limit,
          search,
          category: categoryParam,
          muscleGroup: muscleGroupParam,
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
    equipamentos: data?.equipamentos ?? [],
    isLoading,
    error,
    total: data?.total ?? 0,
    mutate,
    ...rest,
  };
};
