'use client';

import type { SelectChangeEvent } from '@mui/material';
import type { GridToolbarProps } from '@mui/x-data-grid';

import { useCallback, useState } from 'react';
import { Select, MenuItem, Checkbox, InputLabel, FormControl, OutlinedInput } from '@mui/material';
import {
  GridToolbarExport,
  GridToolbarContainer,
  GridToolbarQuickFilter,
  GridToolbarFilterButton,
  GridToolbarColumnsButton,
  GridToolbarDensitySelector,
  useGridApiContext,
  useGridSelector,
  getDefaultGridFilterModel,
} from '@mui/x-data-grid';

const statusOptions = ['Ativo', 'Inativo', 'Férias', 'Afastado', 'Demitido'];

export const TreinadorToolbar = (params: GridToolbarProps) => {
  const api = useGridApiContext();
  const tableFilters = useGridSelector(api, getDefaultGridFilterModel);
  const currentStatusFilter = tableFilters.items.find((item) => item.field === 'Status');

  // Estado local para seleção múltipla
  const [status, setStatus] = useState<string[]>(
    currentStatusFilter?.value
      ? Array.isArray(currentStatusFilter.value)
        ? currentStatusFilter.value
        : [currentStatusFilter.value]
      : []
  );

  const handleChangeStatus = useCallback((event: SelectChangeEvent<string[]>) => {
    const { value } = event.target;
    setStatus(typeof value === 'string' ? value.split(',') : value);
  }, []);

  // Só aplica no DataGrid ao clicar em "Aplicar"
  const handleFilterStatus = useCallback(() => {
    const newFilters = tableFilters.items.filter((item) => item.field !== 'Status');

    // Remove valores null e vazios do array
    const cleanStatus = status.filter((s) => s && s !== 'null' && s.trim() !== '');

    console.log('[TreinadorToolbar] - Status selecionado:', status);
    console.log('[TreinadorToolbar] - Status limpo:', cleanStatus);

    if (cleanStatus.length > 0) {
      // Se há apenas um status selecionado, usa 'is', senão usa 'isAnyOf'
      if (cleanStatus.length === 1) {
        newFilters.push({ field: 'Status', operator: 'is', value: cleanStatus[0] });
      } else {
        newFilters.push({ field: 'Status', operator: 'isAnyOf', value: cleanStatus });
      }
    }

    console.log('[TreinadorToolbar] - Novos filtros:', newFilters);
    console.log('[TreinadorToolbar] - FilterModel:', { items: newFilters });
    api.current.setFilterModel({ items: newFilters });
  }, [api, tableFilters.items, status]);

  return (
    <GridToolbarContainer {...params}>
      <GridToolbarQuickFilter />

      <FormControl sx={{ flexShrink: 0, width: { xs: 1, md: 200 } }}>
        <InputLabel htmlFor="filter-status-select">Status</InputLabel>
        <Select
          multiple
          value={status}
          onChange={handleChangeStatus}
          onClose={handleFilterStatus}
          input={<OutlinedInput label="Status" />}
          renderValue={(selected) => selected.join(', ')}
          inputProps={{ id: 'filter-status-select' }}
          MenuProps={{ PaperProps: { sx: { maxHeight: 240 } } }}
        >
          {statusOptions.map((option) => (
            <MenuItem key={option} value={option}>
              <Checkbox disableRipple size="small" checked={status.includes(option)} />
              {option}
            </MenuItem>
          ))}
          <MenuItem onClick={handleFilterStatus} sx={{ justifyContent: 'center', fontWeight: 600 }}>
            Aplicar
          </MenuItem>
        </Select>
      </FormControl>

      <GridToolbarExport />
      <GridToolbarColumnsButton />
      <GridToolbarFilterButton />
      <GridToolbarDensitySelector />
    </GridToolbarContainer>
  );
};
