import type { ApiResponse, PaginationParams } from 'src/types/api';

import useSWR from 'swr';

import { fetcher, endpoints } from 'src/lib/axios';

import type { IExercise, IExerciseTableFilters } from '../types';

type ExerciseListParams = PaginationParams &
  IExerciseTableFilters & {
    tenantId: string;
  };

export const useListExercicios = (params: ExerciseListParams) => {
  const { page = 1, limit = 10, search = '', equipment = null, tenantId } = params;

  // Converte arrays para string se necessário
  const equipmentParam = Array.isArray(equipment)
    ? equipment.filter((e) => e && e !== 'null' && e.trim() !== '').join(',')
    : equipment;

  const { data, isLoading, error, mutate, ...rest } = useSWR<ApiResponse<IExercise, 'exercicios'>>(
    [
      endpoints.exercicio.list,
      { params: { page, limit, search, equipment: equipmentParam, tenantId } },
    ],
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
