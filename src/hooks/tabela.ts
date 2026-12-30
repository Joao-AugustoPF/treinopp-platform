import type {
  GridSortModel,
  GridFilterModel,
  GridPaginationModel,
  GridRowSelectionModel,
  GridColumnVisibilityModel,
} from '@mui/x-data-grid';

export type EstadoTabela = {
  pagination: GridPaginationModel;
  sort: GridSortModel;
  filters: GridFilterModel;
  visibleColumns: GridColumnVisibilityModel;
  selectedIds: GridRowSelectionModel;
  criterios: string;
};

export type MudancaTabela =
  | { tipo: 'pagina'; valor: GridPaginationModel }
  | { tipo: 'ordenacao'; valor: GridSortModel }
  | { tipo: 'filtros'; valor: GridFilterModel }
  | { tipo: 'criterios'; valor: string }
  | { tipo: 'visibilidade'; valor: GridColumnVisibilityModel }
  | { tipo: 'selecao'; valor: GridRowSelectionModel };

export function criarTabela(criterios: string, sort: GridSortModel = []): EstadoTabela {
  return {
    pagination: { page: 0, pageSize: 10 },
    sort,
    filters: { items: [] },
    visibleColumns: {},
    selectedIds: { type: 'include', ids: new Set() },
    criterios,
  };
}

export function mudarTabela(estado: EstadoTabela, mudanca: MudancaTabela): EstadoTabela {
  const primeiraPagina = { ...estado.pagination, page: 0 };
  switch (mudanca.tipo) {
    case 'pagina':
      return {
        ...estado,
        pagination:
          mudanca.valor.pageSize !== estado.pagination.pageSize
            ? { ...mudanca.valor, page: 0 }
            : mudanca.valor,
      };
    case 'ordenacao':
      if (JSON.stringify(estado.sort) === JSON.stringify(mudanca.valor)) return estado;
      return { ...estado, sort: mudanca.valor, pagination: primeiraPagina };
    case 'filtros':
      if (JSON.stringify(estado.filters) === JSON.stringify(mudanca.valor)) return estado;
      return {
        ...estado,
        filters: mudanca.valor,
        pagination: primeiraPagina,
        selectedIds: { type: 'include', ids: new Set() },
      };
    case 'criterios':
      if (estado.criterios === mudanca.valor) return estado;
      return {
        ...estado,
        criterios: mudanca.valor,
        pagination: primeiraPagina,
        selectedIds: { type: 'include', ids: new Set() },
      };
    case 'visibilidade':
      return { ...estado, visibleColumns: mudanca.valor };
    case 'selecao':
      return { ...estado, selectedIds: mudanca.valor };
    default:
      throw new Error('Mudança de tabela inválida.');
  }
}
