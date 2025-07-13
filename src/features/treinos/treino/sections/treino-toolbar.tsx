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

interface OptionType {
  value: string;
  label: string;
}

// Interface para aluno
interface IAluno {
  Id: string;
  Nome: string;
  Email?: string;
}

// Hook para buscar planos únicos dos treinos
const usePlanOptions = (tenantId: string) => {
  const { data, isLoading, error } = useSWR<ApiResponse<any, 'treinos'>>(
    tenantId ? [endpoints.treino.list, { params: { tenantId, limit: 100 } }] : null,
    fetcher,
    { keepPreviousData: true }
  );

  // Extrai planos únicos dos treinos
  const planOptions = data?.treinos
    ? Array.from(new Set(data.treinos.map((treino) => treino.Plan)))
        .filter((plan) => plan && plan.trim() !== '')
        .map((plan) => ({
          value: plan,
          label: plan,
        }))
    : [];

  return {
    planOptions,
    isLoading,
    error,
  };
};

// Hook para buscar alunos
const useAlunoOptions = (tenantId: string) => {
  const { data, isLoading, error } = useSWR<ApiResponse<IAluno, 'alunos'>>(
    tenantId ? [endpoints.aluno.list, { params: { tenantId, limit: 100 } }] : null,
    fetcher,
    { keepPreviousData: true }
  );

  console.log('[Treino Toolbar] Aluno Data:', data);

  const alunoOptions =
    data?.alunos?.map((aluno) => ({
      value: aluno.Id,
      label: aluno.Nome,
    })) || [];

  console.log('[Treino Toolbar] Aluno Options:', alunoOptions);

  return {
    alunoOptions,
    isLoading,
    error,
  };
};

export const TreinoToolbar = (params: GridToolbarProps) => {
  const { workspace } = useSettingsContext();
  const tenantId = workspace?.tenantId || workspace?.id || '';
  const { planOptions, isLoading: isLoadingPlans } = usePlanOptions(tenantId);
  const { alunoOptions, isLoading: isLoadingAlunos } = useAlunoOptions(tenantId);

  const api = useGridApiContext();
  const tableFilters = useGridSelector(api, getDefaultGridFilterModel);
  const currentPlanFilter = tableFilters.items.find((item) => item.field === 'Plan');
  const currentAlunoFilter = tableFilters.items.find((item) => item.field === 'MemberProfileId');

  // Estado local para seleção múltipla
  const [plan, setPlan] = useState<string[]>(
    currentPlanFilter?.value
      ? Array.isArray(currentPlanFilter.value)
        ? currentPlanFilter.value
        : [currentPlanFilter.value]
      : []
  );
  const [aluno, setAluno] = useState<string[]>(
    currentAlunoFilter?.value
      ? Array.isArray(currentAlunoFilter.value)
        ? currentAlunoFilter.value
        : [currentAlunoFilter.value]
      : []
  );

  const handleChangePlan = useCallback((event: SelectChangeEvent<string[]>) => {
    const { value } = event.target;
    setPlan(typeof value === 'string' ? value.split(',') : value);
  }, []);

  const handleChangeAluno = useCallback((event: SelectChangeEvent<string[]>) => {
    const { value } = event.target;
    setAluno(typeof value === 'string' ? value.split(',') : value);
  }, []);

  // Só aplica no DataGrid ao clicar em "Aplicar"
  const handleFilterPlan = useCallback(() => {
    const newFilters = tableFilters.items.filter((item) => item.field !== 'Plan');

    // Remove valores null e vazios do array
    const cleanPlan = plan.filter((p) => p && p !== 'null' && p.trim() !== '');

    if (cleanPlan.length > 0) {
      // Se há apenas um plano selecionado, usa 'is', senão usa 'isAnyOf'
      if (cleanPlan.length === 1) {
        newFilters.push({ field: 'Plan', operator: 'is', value: cleanPlan[0] });
      } else {
        newFilters.push({ field: 'Plan', operator: 'isAnyOf', value: cleanPlan });
      }
    }

    // Mantém o filtro de aluno se existir
    if (currentAlunoFilter?.value) {
      newFilters.push(currentAlunoFilter);
    }

    api.current.setFilterModel({ items: newFilters });
  }, [api, tableFilters.items, plan, currentAlunoFilter]);

  const handleFilterAluno = useCallback(() => {
    const newFilters = tableFilters.items.filter((item) => item.field !== 'MemberProfileId');

    // Remove valores null e vazios do array
    const cleanAluno = aluno.filter((a) => a && a !== 'null' && a.trim() !== '');

    if (cleanAluno.length > 0) {
      // Se há apenas um aluno selecionado, usa 'is', senão usa 'isAnyOf'
      if (cleanAluno.length === 1) {
        newFilters.push({ field: 'MemberProfileId', operator: 'is', value: cleanAluno[0] });
      } else {
        newFilters.push({ field: 'MemberProfileId', operator: 'isAnyOf', value: cleanAluno });
      }
    }

    // Mantém o filtro de plano se existir
    if (currentPlanFilter?.value) {
      newFilters.push(currentPlanFilter);
    }

    api.current.setFilterModel({ items: newFilters });
  }, [api, tableFilters.items, aluno, currentPlanFilter]);

  return (
    <GridToolbarContainer {...params}>
      <GridToolbarQuickFilter />

      <FormControl sx={{ flexShrink: 0, width: { xs: 1, md: 200 } }}>
        <InputLabel htmlFor="filter-plan-select">Plano</InputLabel>
        <Select
          multiple
          value={plan}
          onChange={handleChangePlan}
          onClose={handleFilterPlan}
          input={<OutlinedInput label="Plano" />}
          renderValue={(selected) => selected.join(', ')}
          inputProps={{ id: 'filter-plan-select' }}
          MenuProps={{ PaperProps: { sx: { maxHeight: 240 } } }}
          disabled={isLoadingPlans}
        >
          {isLoadingPlans ? (
            <MenuItem disabled>
              <CircularProgress size={20} sx={{ mr: 1 }} />
              Carregando...
            </MenuItem>
          ) : (
            planOptions.map((option: OptionType) => (
              <MenuItem key={option.value} value={option.value}>
                <Checkbox disableRipple size="small" checked={plan.includes(option.value)} />
                {option.label}
              </MenuItem>
            ))
          )}
          <MenuItem onClick={handleFilterPlan} sx={{ justifyContent: 'center', fontWeight: 600 }}>
            Aplicar
          </MenuItem>
        </Select>
      </FormControl>

      <FormControl sx={{ flexShrink: 0, width: { xs: 1, md: 200 } }}>
        <InputLabel htmlFor="filter-aluno-select">Aluno</InputLabel>
        <Select
          multiple
          value={aluno}
          onChange={handleChangeAluno}
          onClose={handleFilterAluno}
          input={<OutlinedInput label="Aluno" />}
          renderValue={(selected) => selected.join(', ')}
          inputProps={{ id: 'filter-aluno-select' }}
          MenuProps={{ PaperProps: { sx: { maxHeight: 240 } } }}
          disabled={isLoadingAlunos}
        >
          {isLoadingAlunos ? (
            <MenuItem disabled>
              <CircularProgress size={20} sx={{ mr: 1 }} />
              Carregando...
            </MenuItem>
          ) : (
            alunoOptions.map((option: OptionType) => (
              <MenuItem key={option.value} value={option.value}>
                <Checkbox disableRipple size="small" checked={aluno.includes(option.value)} />
                {option.label}
              </MenuItem>
            ))
          )}
          <MenuItem onClick={handleFilterAluno} sx={{ justifyContent: 'center', fontWeight: 600 }}>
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
