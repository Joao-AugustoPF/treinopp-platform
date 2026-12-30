import type { UseSetStateReturn } from 'minimal-shared/hooks';

import { Box, Chip, Stack, Button, Typography } from '@mui/material';

import { Iconify } from 'src/components/iconify';

import { statusLabels } from './table-columns';

import type { Status, IAlunoTableFilters } from '../types/aluno';

type Props = {
  busca: string;
  filters: UseSetStateReturn<IAlunoTableFilters>;
  totalResults: number;
  onReset: () => void;
};

export function AlunoFiltersResult({ busca, filters, totalResults, onReset }: Props) {
  const { state, setState, resetState } = filters;
  if (!busca.trim() && !state.status) return null;

  function limpar() {
    resetState();
    onReset();
  }

  return (
    <Stack spacing={1.5} sx={{ px: 2.5, pb: 2.5 }}>
      <Typography variant="body2" color="text.secondary">
        <Box component="strong" sx={{ color: 'text.primary' }}>
          {totalResults}
        </Box>{' '}
        {totalResults === 1 ? 'resultado encontrado' : 'resultados encontrados'}
      </Typography>
      <Stack direction="row" useFlexGap sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        {busca.trim() && (
          <Chip size="small" variant="soft" label={'Busca: ' + busca.trim()} onDelete={onReset} />
        )}
        {state.status && (
          <Chip
            size="small"
            variant="soft"
            label={statusLabels[state.status as Status]}
            onDelete={() => setState({ status: '' })}
          />
        )}
        <Button
          color="error"
          size="small"
          startIcon={<Iconify icon="solar:trash-bin-trash-bold" />}
          onClick={limpar}
        >
          Limpar
        </Button>
      </Stack>
    </Stack>
  );
}
