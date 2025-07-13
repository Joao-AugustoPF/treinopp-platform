import { useTable } from 'src/hooks/use-table';
import type { IPlanTableFilters } from '../types/plan';

export const usePlanTable = () => {
  const table = useTable<IPlanTableFilters>();

  // Extrai os filtros específicos do plano
  const filter: IPlanTableFilters = {
    search: table.search,
    duracao: null,
  };

  // Extrai os filtros de duração
  table.filters.items.forEach((item) => {
    if (item.field === 'Duracao') {
      if (Array.isArray(item.value)) {
        filter.duracao = item.value.filter((v) => v && v !== 'null' && v.trim() !== '');
      } else if (item.value) {
        filter.duracao = [item.value];
      }
    }
  });

  // Se não há filtros de duração, define como null
  if (!filter.duracao || filter.duracao.length === 0) {
    filter.duracao = null;
  }

  return {
    ...table,
    filter,
  };
};
