import { useSetState } from 'minimal-shared/hooks';
import type { ITreinoTableFilters } from '../types';

const initialState: ITreinoTableFilters = {
  search: '',
  plan: null,
  aluno: null,
};

export const useTreinoFilters = () => {
  const filters = useSetState(initialState);

  const hasActiveFilters = () => {
    return (
      filters.state.search !== '' ||
      (filters.state.plan && filters.state.plan.length > 0) ||
      (filters.state.aluno && filters.state.aluno.length > 0)
    );
  };

  const resetFilters = () => {
    filters.resetState();
  };

  return {
    ...filters,
    hasActiveFilters,
    resetFilters,
  };
};
