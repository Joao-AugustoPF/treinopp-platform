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

const categoryOptions = ['Força', 'Cardio', 'Flexibilidade', 'HIIT', 'Resistência', 'Mobilidade'];

const muscleGroupOptions = [
  'Peito',
  'Costas',
  'Ombros',
  'Bíceps',
  'Tríceps',
  'Abdômen',
  'Quadríceps',
  'Posteriores',
  'Panturrilhas',
  'Glúteos',
  'Cardio',
  'Flexibilidade',
];

export const EquipamentoToolbar = (params: GridToolbarProps) => {
  const api = useGridApiContext();
  const tableFilters = useGridSelector(api, getDefaultGridFilterModel);
  const currentCategoryFilter = tableFilters.items.find((item) => item.field === 'Category');
  const currentMuscleGroupFilter = tableFilters.items.find((item) => item.field === 'MuscleGroup');

  // Estado local para seleção múltipla
  const [category, setCategory] = useState<string[]>(
    currentCategoryFilter?.value
      ? Array.isArray(currentCategoryFilter.value)
        ? currentCategoryFilter.value
        : [currentCategoryFilter.value]
      : []
  );
  const [muscleGroup, setMuscleGroup] = useState<string[]>(
    currentMuscleGroupFilter?.value
      ? Array.isArray(currentMuscleGroupFilter.value)
        ? currentMuscleGroupFilter.value
        : [currentMuscleGroupFilter.value]
      : []
  );

  const handleChangeCategory = useCallback((event: SelectChangeEvent<string[]>) => {
    const { value } = event.target;
    setCategory(typeof value === 'string' ? value.split(',') : value);
  }, []);

  const handleChangeMuscleGroup = useCallback((event: SelectChangeEvent<string[]>) => {
    const { value } = event.target;
    setMuscleGroup(typeof value === 'string' ? value.split(',') : value);
  }, []);

  // Só aplica no DataGrid ao clicar em "Aplicar"
  const handleFilterCategory = useCallback(() => {
    const newFilters = tableFilters.items.filter((item) => item.field !== 'Category');

    // Remove valores null e vazios do array
    const cleanCategory = category.filter((c) => c && c !== 'null' && c.trim() !== '');

    if (cleanCategory.length > 0) {
      // Se há apenas uma categoria selecionada, usa 'is', senão usa 'isAnyOf'
      if (cleanCategory.length === 1) {
        newFilters.push({ field: 'Category', operator: 'is', value: cleanCategory[0] });
      } else {
        newFilters.push({ field: 'Category', operator: 'isAnyOf', value: cleanCategory });
      }
    }

    // Mantém o filtro de grupo muscular se existir
    if (currentMuscleGroupFilter?.value) {
      newFilters.push(currentMuscleGroupFilter);
    }

    api.current.setFilterModel({ items: newFilters });
  }, [api, tableFilters.items, category, currentMuscleGroupFilter]);

  const handleFilterMuscleGroup = useCallback(() => {
    const newFilters = tableFilters.items.filter((item) => item.field !== 'MuscleGroup');

    // Remove valores null e vazios do array
    const cleanMuscleGroup = muscleGroup.filter((m) => m && m !== 'null' && m.trim() !== '');

    if (cleanMuscleGroup.length > 0) {
      // Se há apenas um grupo muscular selecionado, usa 'is', senão usa 'isAnyOf'
      if (cleanMuscleGroup.length === 1) {
        newFilters.push({ field: 'MuscleGroup', operator: 'is', value: cleanMuscleGroup[0] });
      } else {
        newFilters.push({ field: 'MuscleGroup', operator: 'isAnyOf', value: cleanMuscleGroup });
      }
    }

    // Mantém o filtro de categoria se existir
    if (currentCategoryFilter?.value) {
      newFilters.push(currentCategoryFilter);
    }

    api.current.setFilterModel({ items: newFilters });
  }, [api, tableFilters.items, muscleGroup, currentCategoryFilter]);

  return (
    <GridToolbarContainer {...params}>
      <GridToolbarQuickFilter />

      <FormControl sx={{ flexShrink: 0, width: { xs: 1, md: 200 } }}>
        <InputLabel htmlFor="filter-category-select">Categoria</InputLabel>
        <Select
          multiple
          value={category}
          onChange={handleChangeCategory}
          onClose={handleFilterCategory}
          input={<OutlinedInput label="Categoria" />}
          renderValue={(selected) => selected.join(', ')}
          inputProps={{ id: 'filter-category-select' }}
          MenuProps={{ PaperProps: { sx: { maxHeight: 240 } } }}
        >
          {categoryOptions.map((option) => (
            <MenuItem key={option} value={option}>
              <Checkbox disableRipple size="small" checked={category.includes(option)} />
              {option}
            </MenuItem>
          ))}
          <MenuItem
            onClick={handleFilterCategory}
            sx={{ justifyContent: 'center', fontWeight: 600 }}
          >
            Aplicar
          </MenuItem>
        </Select>
      </FormControl>

      <FormControl sx={{ flexShrink: 0, width: { xs: 1, md: 200 } }}>
        <InputLabel htmlFor="filter-muscle-group-select">Grupo Muscular</InputLabel>
        <Select
          multiple
          value={muscleGroup}
          onChange={handleChangeMuscleGroup}
          onClose={handleFilterMuscleGroup}
          input={<OutlinedInput label="Grupo Muscular" />}
          renderValue={(selected) => selected.join(', ')}
          inputProps={{ id: 'filter-muscle-group-select' }}
          MenuProps={{ PaperProps: { sx: { maxHeight: 240 } } }}
        >
          {muscleGroupOptions.map((option) => (
            <MenuItem key={option} value={option}>
              <Checkbox disableRipple size="small" checked={muscleGroup.includes(option)} />
              {option}
            </MenuItem>
          ))}
          <MenuItem
            onClick={handleFilterMuscleGroup}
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
