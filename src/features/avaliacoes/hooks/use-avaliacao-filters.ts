import { useSetState } from 'minimal-shared/hooks';

import type { IAvaliacaoTableFilters } from '../types';

export const useAvaliacaoFilters = () => {
  const filterState = useSetState<IAvaliacaoTableFilters>({
    search: '',
    status: undefined,
    dataInicio: '',
    dataFim: '',
    treinadorId: '',
  });

  const hasActiveFilters = () => {
    const { state } = filterState;
    return !!(state.status || state.dataInicio || state.dataFim || state.treinadorId);
  };

  return {
    ...filterState,
    hasActiveFilters,
  };
};
