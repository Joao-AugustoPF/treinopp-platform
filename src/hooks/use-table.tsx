import type {
  GridSortModel,
  GridFilterModel,
  GridPaginationModel,
  GridRowSelectionModel,
  GridColumnVisibilityModel,
} from '@mui/x-data-grid';

import { useState, useCallback } from 'react';

import { criarTabela, mudarTabela, type MudancaTabela } from './tabela';

export type UseTableReturn = {
  pagination: GridPaginationModel;
  sort: GridSortModel;
  visibleColumns: GridColumnVisibilityModel;
  selectedIds: GridRowSelectionModel;
  filters: GridFilterModel;
  onChangeSort: (_sort: GridSortModel) => void;
  onChangePagination: (_pagination: GridPaginationModel) => void;
  onChangeVisibleColumns: (_visibleColumns: GridColumnVisibilityModel) => void;
  onChangeSelectedIds: (_selectedIds: GridRowSelectionModel) => void;
  onChangeFilters: (_filters: GridFilterModel) => void;
};

type UseTableProps = {
  criterios: string;
  sortInicial?: GridSortModel;
};

export function useTable({ criterios, sortInicial }: UseTableProps): UseTableReturn {
  const [estado, setEstado] = useState(() => criarTabela(criterios, sortInicial));
  const mudar = useCallback((mudanca: MudancaTabela) => {
    setEstado((anterior) => mudarTabela(anterior, mudanca));
  }, []);

  // Ajusta a página antes de consultar a API com os novos critérios.
  if (estado.criterios !== criterios) {
    setEstado(mudarTabela(estado, { tipo: 'criterios', valor: criterios }));
  }

  const onChangeSort = useCallback(
    (valor: GridSortModel) => mudar({ tipo: 'ordenacao', valor }),
    [mudar]
  );
  const onChangePagination = useCallback(
    (valor: GridPaginationModel) => mudar({ tipo: 'pagina', valor }),
    [mudar]
  );
  const onChangeVisibleColumns = useCallback(
    (valor: GridColumnVisibilityModel) => mudar({ tipo: 'visibilidade', valor }),
    [mudar]
  );
  const onChangeSelectedIds = useCallback(
    (valor: GridRowSelectionModel) => mudar({ tipo: 'selecao', valor }),
    [mudar]
  );
  const onChangeFilters = useCallback(
    (valor: GridFilterModel) => mudar({ tipo: 'filtros', valor }),
    [mudar]
  );

  return {
    ...estado,
    onChangeSort,
    onChangePagination,
    onChangeVisibleColumns,
    onChangeSelectedIds,
    onChangeFilters,
  };
}
