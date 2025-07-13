import type { SxProps, Theme } from '@mui/material/styles';
import type { UseSetStateReturn } from 'minimal-shared/hooks';
import type { ITreinoTableFilters } from '../types';

import { Stack, Chip, Button, Typography, Box } from '@mui/material';

import { Iconify } from 'src/components/iconify';

// ----------------------------------------------------------------------

type Props = {
  filters: UseSetStateReturn<ITreinoTableFilters> & {
    hasActiveFilters: () => boolean;
    resetFilters: () => void;
  };
  totalResults: number;
  sx?: SxProps<Theme>;
  // Props para mapear IDs para nomes
  planOptions?: Array<{ value: string; label: string }>;
  alunoOptions?: Array<{ value: string; label: string }>;
};

export function TreinoTableFiltersResult({
  filters,
  totalResults,
  sx,
  planOptions = [],
  alunoOptions = [],
}: Props) {
  const { state: currentFilters, resetFilters } = filters;

  const handleResetFilters = () => {
    resetFilters();
  };

  const renderLabel = (name: string, value: string | string[]) => {
    const getLabel = (val: string) => {
      if (name === 'plan') {
        return val; // Plan já é o nome
      }
      if (name === 'aluno') {
        // Se o valor é um ID, tenta encontrar o nome nas opções
        const aluno = alunoOptions.find((a) => a.value === val);
        return aluno ? aluno.label : val;
      }
      return val;
    };

    const label = Array.isArray(value) ? value.map(getLabel).join(', ') : getLabel(value);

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

        {currentFilters.plan && currentFilters.plan.length > 0 && (
          <>
            <Box component="span" sx={{ color: 'text.secondary', ml: 1 }}>
              Plano:
            </Box>
            {renderLabel('plan', currentFilters.plan)}
          </>
        )}

        {currentFilters.aluno && currentFilters.aluno.length > 0 && (
          <>
            <Box component="span" sx={{ color: 'text.secondary', ml: 1 }}>
              Aluno:
            </Box>
            {renderLabel('aluno', currentFilters.aluno)}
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
