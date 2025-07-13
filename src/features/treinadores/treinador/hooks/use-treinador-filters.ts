import { useSetState } from 'minimal-shared/hooks';

import type { ITreinadorTableFilters } from '../types';

const defaultFilters: ITreinadorTableFilters = {
  search: '',
  status: null,
};

export const useTreinadorFilters = () => {
  const filters = useSetState<ITreinadorTableFilters>(defaultFilters);

  const resetFilters = () => {
    filters.resetState();
  };

  const hasActiveFilters = () => {
    const { state } = filters;
    return Boolean(state.search || (state.status && state.status.length > 0));
  };

  return {
    ...filters,
    resetFilters,
    hasActiveFilters,
  };
};
