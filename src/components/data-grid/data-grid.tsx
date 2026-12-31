import type { UseTableReturn } from 'src/hooks/use-table';
import type {
  GridRowId,
  GridValidRowModel,
  DataGridProps as MuiDataGridProps,
} from '@mui/x-data-grid';

import { gridClasses, DataGrid as MuiDataGrid } from '@mui/x-data-grid';

import { EmptyContent } from '../empty-content';

type LinhaTabela = GridValidRowModel & { Id: GridRowId };

type DataGridProps<R extends LinhaTabela> = Omit<
  MuiDataGridProps<R>,
  | 'pagination'
  | 'paginationModel'
  | 'sortModel'
  | 'filterModel'
  | 'rowSelectionModel'
  | 'columnVisibilityModel'
> & { table: UseTableReturn };

export function DataGrid<R extends LinhaTabela>({ table, ...props }: DataGridProps<R>) {
  return (
    <MuiDataGrid
      {...props}
      pagination
      paginationModel={table.pagination}
      sortModel={table.sort}
      columnVisibilityModel={table.visibleColumns}
      rowSelectionModel={table.selectedIds}
      filterModel={table.filters}
      onPaginationModelChange={table.onChangePagination}
      onSortModelChange={table.onChangeSort}
      onRowSelectionModelChange={table.onChangeSelectedIds}
      onColumnVisibilityModelChange={table.onChangeVisibleColumns}
      onFilterModelChange={table.onChangeFilters}
      paginationMode="server"
      sortingMode="server"
      sortingOrder={['asc', 'desc']}
      filterMode="server"
      disableColumnFilter
      checkboxSelection
      disableRowSelectionExcludeModel
      keepNonExistentRowsSelected
      disableRowSelectionOnClick
      getRowId={(row) => row.Id}
      getRowHeight={props.getRowHeight ?? ((params) => (params.densityFactor ?? 1) * 64)}
      pageSizeOptions={[5, 10, 20]}
      slots={{
        noRowsOverlay: () => <EmptyContent />,
        noResultsOverlay: () => <EmptyContent title="Nenhum resultado encontrado" />,
      }}
      sx={{ [`& .${gridClasses.cell}`]: { alignItems: 'center', display: 'inline-flex' } }}
    />
  );
}
