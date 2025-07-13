import type { IAvaliacaoTableFilters } from '../types';
import type { SelectChangeEvent } from '@mui/material/Select';
import type { UseSetStateReturn } from 'minimal-shared/hooks';

import { useCallback } from 'react';

import { Select, MenuItem, InputLabel, FormControl, OutlinedInput, Stack } from '@mui/material';

import { useListTreinadores } from 'src/features/treinadores/treinador/hooks/use-treinador';
import { useSettingsContext } from 'src/components/settings';

import { StatusAvaliacao } from '../types';

// ----------------------------------------------------------------------

type Props = {
  filters: UseSetStateReturn<IAvaliacaoTableFilters>;
  options: {
    status: {
      value: string;
      label: string;
    }[];
  };
};

export function AvaliacaoTableToolbar({ filters, options }: Props) {
  const { state: currentFilters, setState: updateFilters } = filters;
  const { workspace } = useSettingsContext();

  // Buscar treinadores para o filtro
  const { treinadores, isLoading: isLoadingTreinadores } = useListTreinadores({
    page: 0,
    limit: 100,
    search: '',
    status: [],
    tenantId: workspace?.tenantId || workspace?.id || '',
  });

  const handleChangeStatus = useCallback(
    (event: SelectChangeEvent) => {
      const {
        target: { value },
      } = event;

      updateFilters({ status: value ? [value as StatusAvaliacao] : [] });
    },
    [updateFilters]
  );

  const handleChangeTreinador = useCallback(
    (event: SelectChangeEvent) => {
      const {
        target: { value },
      } = event;

      updateFilters({ treinadorId: value });
    },
    [updateFilters]
  );

  const renderStatus = (
    <FormControl fullWidth>
      <InputLabel>Status</InputLabel>

      <Select
        value={currentFilters.status?.[0] || ''}
        onChange={handleChangeStatus}
        input={<OutlinedInput label="Status" />}
      >
        <MenuItem value="">
          <em>Todos</em>
        </MenuItem>
        {options.status.map((option) => (
          <MenuItem key={option.value} value={option.value}>
            {option.label}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );

  const renderTreinador = (
    <FormControl fullWidth>
      <InputLabel>Treinador</InputLabel>

      <Select
        value={currentFilters.treinadorId || ''}
        onChange={handleChangeTreinador}
        input={<OutlinedInput label="Treinador" />}
      >
        <MenuItem value="">
          <em>Todos</em>
        </MenuItem>
        {treinadores.map((treinador) => (
          <MenuItem key={treinador.Id} value={treinador.Id}>
            {treinador.Nome}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );

  return (
    <>
      <Stack
        spacing={2}
        alignItems={{ xs: 'flex-end', md: 'center' }}
        direction={{
          xs: 'column',
          md: 'row',
        }}
        sx={{
          p: 2.5,
          pr: { xs: 2.5, md: 1 },
        }}
      >
        <Stack direction="row" spacing={2} flexGrow={1} alignItems="center">
          {renderStatus}
          {renderTreinador}
        </Stack>
      </Stack>
    </>
  );
}
