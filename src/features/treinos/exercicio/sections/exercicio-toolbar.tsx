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
  CircularProgress,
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

import { useSettingsContext } from 'src/components/settings';
import useSWR from 'swr';
import { fetcher, endpoints } from 'src/lib/axios';
import type { ApiResponse } from 'src/types/api';
import type { IEquipamento } from 'src/features/treinos/equipamento/types/equipamento';

interface OptionType {
  value: string;
  label: string;
}

// Hook para buscar equipamentos
const useEquipmentOptions = (tenantId: string) => {
  const { data, isLoading, error } = useSWR<ApiResponse<IEquipamento, 'equipamentos'>>(
    tenantId ? [endpoints.equipamento.list, { params: { tenantId, limit: 100 } }] : null,
    fetcher,
    { keepPreviousData: true }
  );

  const equipmentOptions =
    data?.equipamentos?.map((equip) => ({
      value: equip.Id,
      label: equip.Name,
    })) || [];

  return {
    equipmentOptions,
    isLoading,
    error,
  };
};

export const ExercicioToolbar = (params: GridToolbarProps) => {
  const { workspace } = useSettingsContext();
  const tenantId = workspace?.tenantId || workspace?.id || '';
  const { equipmentOptions, isLoading: isLoadingEquipment } = useEquipmentOptions(tenantId);

  const api = useGridApiContext();
  const tableFilters = useGridSelector(api, getDefaultGridFilterModel);
  const currentEquipmentFilter = tableFilters.items.find((item) => item.field === 'EquipmentId');

  // Estado local para seleção múltipla
  const [equipment, setEquipment] = useState<string[]>(
    currentEquipmentFilter?.value
      ? Array.isArray(currentEquipmentFilter.value)
        ? currentEquipmentFilter.value
        : [currentEquipmentFilter.value]
      : []
  );

  const handleChangeEquipment = useCallback((event: SelectChangeEvent<string[]>) => {
    const { value } = event.target;
    setEquipment(typeof value === 'string' ? value.split(',') : value);
  }, []);

  // Só aplica no DataGrid ao clicar em "Aplicar"
  const handleFilterEquipment = useCallback(() => {
    const newFilters = tableFilters.items.filter((item) => item.field !== 'EquipmentId');

    // Remove valores null e vazios do array
    const cleanEquipment = equipment.filter((e) => e && e !== 'null' && e.trim() !== '');

    if (cleanEquipment.length > 0) {
      // Se há apenas um equipamento selecionado, usa 'is', senão usa 'isAnyOf'
      if (cleanEquipment.length === 1) {
        newFilters.push({ field: 'EquipmentId', operator: 'is', value: cleanEquipment[0] });
      } else {
        newFilters.push({ field: 'EquipmentId', operator: 'isAnyOf', value: cleanEquipment });
      }
    }

    api.current.setFilterModel({ items: newFilters });
  }, [api, tableFilters.items, equipment]);

  return (
    <GridToolbarContainer {...params}>
      <GridToolbarQuickFilter />

      <FormControl sx={{ flexShrink: 0, width: { xs: 1, md: 200 } }}>
        <InputLabel htmlFor="filter-equipment-select">Equipamento</InputLabel>
        <Select
          multiple
          value={equipment}
          onChange={handleChangeEquipment}
          onClose={handleFilterEquipment}
          input={<OutlinedInput label="Equipamento" />}
          renderValue={(selected) => selected.join(', ')}
          inputProps={{ id: 'filter-equipment-select' }}
          MenuProps={{ PaperProps: { sx: { maxHeight: 240 } } }}
          disabled={isLoadingEquipment}
        >
          {isLoadingEquipment ? (
            <MenuItem disabled>
              <CircularProgress size={20} sx={{ mr: 1 }} />
              Carregando...
            </MenuItem>
          ) : (
            equipmentOptions.map((option: OptionType) => (
              <MenuItem key={option.value} value={option.value}>
                <Checkbox disableRipple size="small" checked={equipment.includes(option.value)} />
                {option.label}
              </MenuItem>
            ))
          )}
          <MenuItem
            onClick={handleFilterEquipment}
            sx={{ justifyContent: 'center', fontWeight: 600 }}
          >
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
