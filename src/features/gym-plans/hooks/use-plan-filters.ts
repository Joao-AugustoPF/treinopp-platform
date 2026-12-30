import { useSetState } from 'minimal-shared/hooks';

export interface IPlanTableFilters {
  duracao: string;
}

const initialState: IPlanTableFilters = {
  duracao: '',
};

export const usePlanFilters = () => {
  const filters = useSetState(initialState);

  const hasActiveFilters = () => filters.state.duracao !== '';

  // Função para obter o range de duração baseado no valor selecionado
  const getDuracaoRange = (duracaoValue: string) => {
    switch (duracaoValue) {
      case '1':
        return { min: 1, max: 1 };
      case '3':
        return { min: 2, max: 3 };
      case '6':
        return { min: 4, max: 6 };
      case '12':
        return { min: 7, max: 12 };
      case '1200':
        return { min: 13, max: 1200 };
      default:
        return null;
    }
  };

  return {
    ...filters,
    hasActiveFilters,
    getDuracaoRange,
  };
};
