import { useSetState } from 'minimal-shared/hooks';

import { filtrosIniciaisAula } from '../aulas-dados';

export interface IAulaTableFilters {
  tipoAula: string;
  status: string;
  treinadorId: number | null;
}

export const useAulaFilters = () => {
  const filters = useSetState(filtrosIniciaisAula);

  const hasActiveFilters = () =>
    filters.state.tipoAula !== '' ||
    filters.state.status !== '' ||
    filters.state.treinadorId !== null;

  return {
    ...filters,
    hasActiveFilters,
  };
};
