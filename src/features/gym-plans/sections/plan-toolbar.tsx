'use client';

import type { SelectChangeEvent } from '@mui/material';
import type { GridToolbarProps } from '@mui/x-data-grid';

import { useCallback, useState } from 'react';
import {
  Select,
  MenuItem,
  Checkbox,
  InputLabel,
  FormControl,
  OutlinedInput,
  Button,
} from '@mui/material';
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

const duracaoOptions = [
  { value: '30', label: 'Até 30 dias' },
  { value: '60', label: '31-60 dias' },
  { value: '90', label: '61-90 dias' },
  { value: '180', label: '91-180 dias' },
  { value: '365', label: '181-365 dias' },
];

export const PlanToolbar = (params: GridToolbarProps) => {
  const api = useGridApiContext();
  const tableFilters = useGridSelector(api, getDefaultGridFilterModel);
  const currentDuracaoFilter = tableFilters.items.find((item) => item.field === 'Duracao');

  // Estado local para seleção múltipla
  const [duracao, setDuracao] = useState<string[]>(
    currentDuracaoFilter?.value
      ? Array.isArray(currentDuracaoFilter.value)
        ? currentDuracaoFilter.value
        : [currentDuracaoFilter.value]
      : []
  );

  const handleChangeDuracao = useCallback((event: SelectChangeEvent<string[]>) => {
    const { value } = event.target;
    const newValue = typeof value === 'string' ? value.split(',') : value;
    setDuracao(newValue);
  }, []);

  // Só aplica no DataGrid ao clicar em "Aplicar"
  const handleFilterDuracao = useCallback(() => {
    const newFilters = tableFilters.items.filter((item) => item.field !== 'Duracao');

    // Remove valores null e vazios do array
    const cleanDuracao = duracao.filter((d) => d && d !== 'null' && d.trim() !== '');

    if (cleanDuracao.length > 0) {
      // Sempre usa 'isAnyOf' para permitir múltiplas seleções
      newFilters.push({ field: 'Duracao', operator: 'isAnyOf', value: cleanDuracao });
    }

    // Aplica o filtro
    api.current.setFilterModel({ items: newFilters });
  }, [api, tableFilters.items, duracao]);

  return (
    <GridToolbarContainer {...params}>
      <GridToolbarQuickFilter />

      <FormControl sx={{ flexShrink: 0, width: { xs: 1, md: 200 } }}>
        <InputLabel htmlFor="filter-duracao-select">Duração</InputLabel>
        <Select
          multiple
          value={duracao}
          onChange={handleChangeDuracao}
          input={<OutlinedInput label="Duração" />}
          renderValue={(selected) => selected.join(', ')}
          inputProps={{ id: 'filter-duracao-select' }}
          MenuProps={{ PaperProps: { sx: { maxHeight: 240 } } }}
        >
          {duracaoOptions.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              <Checkbox disableRipple size="small" checked={duracao.includes(option.value)} />
              {option.label}
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      <Button variant="outlined" size="small" onClick={handleFilterDuracao} sx={{ ml: 1 }}>
        Aplicar
      </Button>

      <GridToolbarExport />
      <GridToolbarColumnsButton />
      <GridToolbarFilterButton />
      <GridToolbarDensitySelector />
    </GridToolbarContainer>
  );
};
