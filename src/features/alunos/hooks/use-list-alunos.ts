'use client';

import type { PaginationParams } from 'src/types/api';

import useSWR from 'swr';
import { useRef } from 'react';

import { request, type Api, type Page, academyPath } from 'src/lib/treinopp';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import {
  paginaAlunos,
  consultaAlunos,
  contagemAlunos,
  type ContagemAlunos,
  escopoContagemAlunos,
} from '../alunos-dados';

import type { IAlunoTableFilters } from '../types/aluno';

type Params = PaginationParams &
  IAlunoTableFilters & { treinadorId?: number; sort?: string; direction?: 'asc' | 'desc' };
export function useListAlunos(params: Params) {
  const { selection, account, membership } = useAuthContext();
  const {
    page = 0,
    limit = 10,
    search = '',
    status = '',
    sort = 'Nome',
    direction = 'asc',
  } = params;
  const id = academiaDoVinculo(selection, account, membership);
  const query = consultaAlunos(page, limit, search, status, sort, direction, params.treinadorId);
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    id && account && selection ? ['alunos', account.id, id, selection.role, query] : null,
    async () => {
      const path = academyPath(id!, '/alunos');
      const pagina = await request<Page<Api['Aluno']>>(path + '?' + query);
      return paginaAlunos(pagina);
    }
  );
  const anterior = useRef<ContagemAlunos | null>(null);
  const escopo =
    id && account && selection ? escopoContagemAlunos(account.id, id, selection.role, query) : null;
  anterior.current = contagemAlunos(escopo, data?.total, anterior.current);
  return {
    alunos: data && id ? data.items : [],
    total: anterior.current?.total ?? 0,
    isLoading,
    isValidating,
    error,
    mutate,
  };
}
