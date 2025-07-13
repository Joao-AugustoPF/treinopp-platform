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

import { useAulaTypesStore } from '../stores/aula-types.store';

const statusOptions = [
  { value: 'scheduled', label: 'Agendada' },
  { value: 'confirmed', label: 'Confirmada' },
  { value: 'in_progress', label: 'Em Andamento' },
  { value: 'completed', label: 'Concluída' },
  { value: 'cancelled', label: 'Cancelada' },
  { value: 'no_show', label: 'Ausente' },
];

export const AulaToolbar = (params: GridToolbarProps) => {
  const api = useGridApiContext();
  const tableFilters = useGridSelector(api, getDefaultGridFilterModel);
  const currentTipoAulaFilter = tableFilters.items.find((item) => item.field === 'TipoAula');
  const currentStatusFilter = tableFilters.items.find((item) => item.field === 'Status');

  const { getActiveTypes } = useAulaTypesStore();
  const activeTypes = getActiveTypes();

  // Estado local para seleção múltipla
  const [tipoAula, setTipoAula] = useState<string[]>(
    currentTipoAulaFilter?.value
      ? Array.isArray(currentTipoAulaFilter.value)
        ? currentTipoAulaFilter.value
        : [currentTipoAulaFilter.value]
      : []
  );
  const [status, setStatus] = useState<string[]>(
    currentStatusFilter?.value
      ? Array.isArray(currentStatusFilter.value)
        ? currentStatusFilter.value
        : [currentStatusFilter.value]
      : []
  );

  const handleChangeTipoAula = useCallback((event: SelectChangeEvent<string[]>) => {
    const { value } = event.target;
    setTipoAula(typeof value === 'string' ? value.split(',') : value);
  }, []);

  const handleChangeStatus = useCallback((event: SelectChangeEvent<string[]>) => {
    const { value } = event.target;
    setStatus(typeof value === 'string' ? value.split(',') : value);
  }, []);

  // Só aplica no DataGrid ao clicar em "Aplicar"
  const handleFilterTipoAula = useCallback(() => {
    const newFilters = tableFilters.items.filter((item) => item.field !== 'TipoAula');

    // Remove valores null e vazios do array
    const cleanTipoAula = tipoAula.filter((t) => t && t !== 'null' && t.trim() !== '');

    if (cleanTipoAula.length > 0) {
      // Se há apenas um tipo selecionado, usa 'is', senão usa 'isAnyOf'
      if (cleanTipoAula.length === 1) {
        newFilters.push({ field: 'TipoAula', operator: 'is', value: cleanTipoAula[0] });
      } else {
        newFilters.push({ field: 'TipoAula', operator: 'isAnyOf', value: cleanTipoAula });
      }
    }

    // Mantém o filtro de status se existir
    if (currentStatusFilter?.value) {
      newFilters.push(currentStatusFilter);
    }

    api.current.setFilterModel({ items: newFilters });
  }, [api, tableFilters.items, tipoAula, currentStatusFilter]);

  const handleFilterStatus = useCallback(() => {
    const newFilters = tableFilters.items.filter((item) => item.field !== 'Status');

    // Remove valores null e vazios do array
    const cleanStatus = status.filter((s) => s && s !== 'null' && s.trim() !== '');

    if (cleanStatus.length > 0) {
      // Se há apenas um status selecionado, usa 'is', senão usa 'isAnyOf'
      if (cleanStatus.length === 1) {
        newFilters.push({ field: 'Status', operator: 'is', value: cleanStatus[0] });
      } else {
        newFilters.push({ field: 'Status', operator: 'isAnyOf', value: cleanStatus });
      }
    }

    // Mantém o filtro de tipo de aula se existir
    if (currentTipoAulaFilter?.value) {
      newFilters.push(currentTipoAulaFilter);
    }

    api.current.setFilterModel({ items: newFilters });
  }, [api, tableFilters.items, status, currentTipoAulaFilter]);

  return (
    <GridToolbarContainer {...params}>
      <GridToolbarQuickFilter />

      <FormControl sx={{ flexShrink: 0, width: { xs: 1, md: 200 } }}>
        <InputLabel htmlFor="filter-tipo-aula-select">Tipo de Aula</InputLabel>
        <Select
          multiple
          value={tipoAula}
          onChange={handleChangeTipoAula}
          onClose={handleFilterTipoAula}
          input={<OutlinedInput label="Tipo de Aula" />}
          renderValue={(selected) => selected.join(', ')}
          inputProps={{ id: 'filter-tipo-aula-select' }}
          MenuProps={{ PaperProps: { sx: { maxHeight: 240 } } }}
        >
          {activeTypes.map((type) => (
            <MenuItem key={type.id} value={type.name}>
              <Checkbox disableRipple size="small" checked={tipoAula.includes(type.name)} />
              {type.label}
            </MenuItem>
          ))}
          <MenuItem
            onClick={handleFilterTipoAula}
            sx={{ justifyContent: 'center', fontWeight: 600 }}
          >
            Aplicar
          </MenuItem>
        </Select>
      </FormControl>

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
            <MenuItem key={option.value} value={option.value}>
              <Checkbox disableRipple size="small" checked={status.includes(option.value)} />
              {option.label}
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
