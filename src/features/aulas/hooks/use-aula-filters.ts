import { useSetState } from 'minimal-shared/hooks';

export interface IAulaTableFilters {
  tipoAula: string[] | null;
  status: string[] | null;
}

const initialState: IAulaTableFilters = {
  tipoAula: null,
  status: null,
};

export const useAulaFilters = () => {
  const filters = useSetState(initialState);

  const hasActiveFilters = () => {
    return (
      (filters.state.tipoAula && filters.state.tipoAula.length > 0) ||
      (filters.state.status && filters.state.status.length > 0)
    );
  };

  return {
    ...filters,
    hasActiveFilters,
  };
};
