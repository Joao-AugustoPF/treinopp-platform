import { useTable } from 'src/hooks/use-table';
import type { ITreinadorTableFilters } from '../types';

export const useTreinadorTable = () => {
  const table = useTable<ITreinadorTableFilters>();

  // Extrai os filtros específicos do treinador
  const filter: ITreinadorTableFilters = {
    search: table.search,
    status: null,
  };

  // Extrai os filtros de status
  table.filters.items.forEach((item) => {
    if (item.field === 'Status') {
      if (Array.isArray(item.value)) {
        filter.status = item.value.filter((v) => v && v !== 'null' && v.trim() !== '');
      } else if (item.value) {
        filter.status = [item.value];
      }
    }
  });

  console.log('useTreinadorTable - table:', {
    search: table.search,
    filter,
    filters: table.filters,
    pagination: table.pagination,
    filterItems: table.filters.items,
  });

  return {
    ...table,
    filter,
  };
};
