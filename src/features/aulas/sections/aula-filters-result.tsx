import type { IAulaTableFilters } from '../hooks/use-aula-filters';
import type { UseSetStateReturn } from 'minimal-shared/hooks';
import type { FiltersResultProps } from 'src/components/filters-result';

import { useCallback } from 'react';

import Chip from '@mui/material/Chip';

import { chipProps, FiltersBlock, FiltersResult } from 'src/components/filters-result';
import { useAulaTypesStore } from '../stores/aula-types.store';

// ----------------------------------------------------------------------

type Props = FiltersResultProps & {
  filters: UseSetStateReturn<IAulaTableFilters>;
  options?: {
    status: {
      value: string;
      label: string;
    }[];
  };
};

export function AulaFiltersResult({ filters, totalResults, sx, options }: Props) {
  const { state: currentFilters, setState: updateFilters, resetState: resetFilters } = filters;
  const { getActiveTypes } = useAulaTypesStore();
  const activeTypes = getActiveTypes();

  const handleRemoveTipoAula = useCallback(() => {
    updateFilters({ tipoAula: [] });
  }, [updateFilters]);

  const handleRemoveStatus = useCallback(() => {
    updateFilters({ status: [] });
  }, [updateFilters]);

  const handleRemoveAll = useCallback(() => {
    resetFilters();
  }, [resetFilters]);

  // Função para obter o label correto baseado no valor
  const getTipoAulaLabel = (value: string) => {
    const typeInfo = activeTypes.find((type) => type.name === value);
    return typeInfo ? typeInfo.label : value;
  };

  const getStatusLabel = (value: string) => {
    if (!options?.status) return value;
    const option = options.status.find((opt) => opt.value === value);
    return option?.label || value;
  };

  const renderTipoAula = currentFilters.tipoAula && currentFilters.tipoAula.length > 0 && (
    <FiltersBlock isShow={!!currentFilters.tipoAula} label="Tipo de Aula:">
      <Chip
        key={currentFilters.tipoAula[0]}
        label={getTipoAulaLabel(currentFilters.tipoAula[0])}
        size="small"
        onDelete={handleRemoveTipoAula}
        {...chipProps}
      />
    </FiltersBlock>
  );

  const renderStatus = currentFilters.status && currentFilters.status.length > 0 && (
    <FiltersBlock isShow={!!currentFilters.status} label="Status:">
      <Chip
        key={currentFilters.status[0]}
        label={getStatusLabel(currentFilters.status[0])}
        size="small"
        onDelete={handleRemoveStatus}
        {...chipProps}
      />
    </FiltersBlock>
  );

  return (
    <FiltersResult totalResults={totalResults} sx={sx}>
      {renderTipoAula}
      {renderStatus}
    </FiltersResult>
  );
}
