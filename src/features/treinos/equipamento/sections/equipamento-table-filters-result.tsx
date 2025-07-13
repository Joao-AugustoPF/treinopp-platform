import type { SxProps, Theme } from '@mui/material/styles';
import type { UseSetStateReturn } from 'minimal-shared/hooks';
import type { IEquipamentoTableFilters } from '../types';

import { Stack, Chip, Button, Typography, Box } from '@mui/material';

import { Iconify } from 'src/components/iconify';

// ----------------------------------------------------------------------

type Props = {
  filters: UseSetStateReturn<IEquipamentoTableFilters> & {
    hasActiveFilters: () => boolean;
    resetFilters: () => void;
  };
  totalResults: number;
  sx?: SxProps<Theme>;
};

export function EquipamentoTableFiltersResult({ filters, totalResults, sx }: Props) {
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
              results found
            </Box>
          </>
        )}

        {currentFilters.category && (
          <>
            <Box component="span" sx={{ color: 'text.secondary', ml: 1 }}>
              Category:
            </Box>
            {renderLabel('category', currentFilters.category)}
          </>
        )}

        {currentFilters.muscleGroup && (
          <>
            <Box component="span" sx={{ color: 'text.secondary', ml: 1 }}>
              Muscle Group:
            </Box>
            {renderLabel('muscleGroup', currentFilters.muscleGroup)}
          </>
        )}
      </Stack>

      {filters.hasActiveFilters() && (
        <Button
          color="error"
          onClick={handleResetFilters}
          startIcon={<Iconify icon="solar:trash-bin-trash-bold" />}
        >
          Clear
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
