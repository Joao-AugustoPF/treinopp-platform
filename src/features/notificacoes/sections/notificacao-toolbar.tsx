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

import { NotificacaoTipo } from '../types/notificacao';

const tipoOptions = [
  { value: NotificacaoTipo.INFO, label: 'Informação' },
  { value: NotificacaoTipo.SUCCESS, label: 'Sucesso' },
  { value: NotificacaoTipo.WARNING, label: 'Aviso' },
  { value: NotificacaoTipo.ERROR, label: 'Erro' },
];

export const NotificacaoToolbar = (params: GridToolbarProps) => {
  const api = useGridApiContext();
  const tableFilters = useGridSelector(api, getDefaultGridFilterModel);
  const currentTipoFilter = tableFilters.items.find((item) => item.field === 'Tipo');

  // Estado local para seleção múltipla
  const [tipo, setTipo] = useState<string[]>(
    currentTipoFilter?.value
      ? Array.isArray(currentTipoFilter.value)
        ? currentTipoFilter.value
        : [currentTipoFilter.value]
      : []
  );

  const handleChangeTipo = useCallback((event: SelectChangeEvent<string[]>) => {
    const { value } = event.target;
    setTipo(typeof value === 'string' ? value.split(',') : value);
  }, []);

  // Só aplica no DataGrid ao clicar em "Aplicar"
  const handleFilterTipo = useCallback(() => {
    const newFilters = tableFilters.items.filter((item) => item.field !== 'Tipo');

    // Remove valores null e vazios do array
    const cleanTipo = tipo.filter((t) => t && t !== 'null' && t.trim() !== '');

    if (cleanTipo.length > 0) {
      // Se há apenas um tipo selecionado, usa 'is', senão usa 'isAnyOf'
      if (cleanTipo.length === 1) {
        newFilters.push({ field: 'Tipo', operator: 'is', value: cleanTipo[0] });
      } else {
        newFilters.push({ field: 'Tipo', operator: 'isAnyOf', value: cleanTipo });
      }
    }

    api.current.setFilterModel({ items: newFilters });
  }, [api, tableFilters.items, tipo]);

  return (
    <GridToolbarContainer {...params}>
      <GridToolbarQuickFilter />

      <FormControl sx={{ flexShrink: 0, width: { xs: 1, md: 200 } }}>
        <InputLabel htmlFor="filter-tipo-select">Tipo</InputLabel>
        <Select
          multiple
          value={tipo}
          onChange={handleChangeTipo}
          onClose={handleFilterTipo}
          input={<OutlinedInput label="Tipo" />}
          renderValue={(selected) => selected.join(', ')}
          inputProps={{ id: 'filter-tipo-select' }}
          MenuProps={{ PaperProps: { sx: { maxHeight: 240 } } }}
        >
          {tipoOptions.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              <Checkbox disableRipple size="small" checked={tipo.includes(option.value)} />
              {option.label}
            </MenuItem>
          ))}
          <MenuItem onClick={handleFilterTipo} sx={{ justifyContent: 'center', fontWeight: 600 }}>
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
