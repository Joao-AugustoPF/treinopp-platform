import { useSetState } from 'minimal-shared/hooks';
import type { IExerciseTableFilters } from '../types';

const initialState: IExerciseTableFilters = {
  search: '',
  equipment: null,
};

export const useExerciseFilters = () => {
  const filters = useSetState(initialState);

  const hasActiveFilters = () => {
    return (
      filters.state.search !== '' || (filters.state.equipment && filters.state.equipment.length > 0)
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
