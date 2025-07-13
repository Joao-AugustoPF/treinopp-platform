import type { SxProps, Theme } from '@mui/material/styles';
import type { UseSetStateReturn } from 'minimal-shared/hooks';
import type { IExerciseTableFilters } from '../types';

import { Stack, Chip, Button, Typography, Box } from '@mui/material';

import { Iconify } from 'src/components/iconify';

// ----------------------------------------------------------------------

type Props = {
  filters: UseSetStateReturn<IExerciseTableFilters> & {
    hasActiveFilters: () => boolean;
    resetFilters: () => void;
  };
  totalResults: number;
  sx?: SxProps<Theme>;
};

export function ExerciseTableFiltersResult({ filters, totalResults, sx }: Props) {
  const { state: currentFilters, resetFilters } = filters;

  const handleResetFilters = () => {
    resetFilters();
  };

  const renderLabel = (name: string, value: string | string[]) => {
    const label = Array.isArray(value) ? value.join(', ') : value;

    return (
      <Chip
        key={name}
        label={label}
        size="small"
        onDelete={handleResetFilters}
        deleteIcon={<Iconify icon="solar:close-circle-bold" />}
      />
    );
  };

  const renderResults = (
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="center" sx={{ typography: 'body2' }}>
        {totalResults > 0 && (
          <>
            <strong>{totalResults}</strong>
            <Box component="span" sx={{ color: 'text.secondary', ml: 0.25 }}>
              resultados encontrados
            </Box>
          </>
        )}

        {currentFilters.equipment && currentFilters.equipment.length > 0 && (
          <>
            <Box component="span" sx={{ color: 'text.secondary', ml: 1 }}>
              Equipamento:
            </Box>
            {renderLabel('equipment', currentFilters.equipment)}
          </>
        )}
      </Stack>

      {filters.hasActiveFilters() && (
        <Button
          color="error"
          onClick={handleResetFilters}
          startIcon={<Iconify icon="solar:trash-bin-trash-bold" />}
        >
          Limpar
        </Button>
      )}
    </Stack>
  );

  return (
    <Stack spacing={2.5} sx={sx}>
      {renderResults}
    </Stack>
  );
}
