import useSWR from 'swr';

import { fetcher, endpoints } from 'src/lib/axios';

import type { IAluno, IAlunoTableFilters } from '../types/aluno';
import { PaginationParams } from 'src/types/api';

type AlunoListParams = PaginationParams & IAlunoTableFilters;

export const useListAlunos = (params: AlunoListParams) => {
  const { page = 1, limit = 10, search = '', status = null, tenantId = '' } = params;

  // Converte arrays para string se necessário
  const statusParam = Array.isArray(status)
    ? status.filter((s) => s && s !== 'null' && s.trim() !== '').join(',')
    : status || '';

  const { data, isLoading, isValidating, error, mutate } = useSWR(
    [endpoints.aluno.list, { params: { page, limit, search, status: statusParam, tenantId } }],
    fetcher
  );

  return {
    alunos: data?.alunos ?? [],
    total: data?.total ?? 0,
    isLoading,
    isValidating,
    error,
    mutate,
  };
};
