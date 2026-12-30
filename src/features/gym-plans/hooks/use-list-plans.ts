import type { Api } from 'src/lib/treinopp';

import useSWR from 'swr';

import { pages, academyPath } from 'src/lib/treinopp';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import { planoParaGrade } from '../dados-planos';
import { filtrarPlanosPorDuracao } from '../plano-filtros';
import { ordenarEPaginarPlanos } from '../financeiro-regras';

export interface ListPlansParams {
  page: number;
  limit: number;
  search?: string;
  duracao?: string;
  duracaoMin?: number;
  duracaoMax?: number;
  sort?: string;
  direcao?: 'asc' | 'desc';
}

export const useListPlans = ({
  page,
  limit,
  search = '',
  duracaoMin,
  duracaoMax,
  sort = 'Nome',
  direcao = 'asc',
}: ListPlansParams) => {
  const { selection, account, membership } = useAuthContext();
  const academia = academiaDoVinculo(selection, account, membership);
  const { data, isLoading, error, mutate } = useSWR(
    academia && account && selection
      ? ['planos', academia, account.id, selection.role, search, duracaoMin, duracaoMax]
      : null,
    async () => {
      const query = search ? '?q=' + encodeURIComponent(search) : '';
      const rows = await pages<Api['Plano']>(academyPath(academia!, '/planos') + query);
      return filtrarPlanosPorDuracao(rows.map(planoParaGrade), duracaoMin, duracaoMax);
    }
  );
  return {
    plans: ordenarEPaginarPlanos(data ?? [], sort, direcao, page, limit),
    total: data?.length ?? 0,
    isLoading,
    error,
    mutate,
  };
};
