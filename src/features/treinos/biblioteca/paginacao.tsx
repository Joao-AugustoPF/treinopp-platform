'use client';

import { Box, IconButton, Typography } from '@mui/material';

import { IconeTreino } from '../visual/icone';

export function PaginacaoBiblioteca({
  page,
  size,
  total,
  onPage,
}: {
  page: number;
  size: number;
  total: number;
  onPage: (page: number) => void;
}) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
      <Typography variant="caption" color="text.secondary">
        {total ? page * size + 1 : 0}–{Math.min((page + 1) * size, total)} de {total}
      </Typography>
      <IconButton
        aria-label="Página anterior"
        disabled={page === 0}
        onClick={() => onPage(page - 1)}
        sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}
      >
        <IconeTreino nome="voltar" />
      </IconButton>
      <IconButton
        aria-label="Próxima página"
        disabled={(page + 1) * size >= total}
        onClick={() => onPage(page + 1)}
        sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}
      >
        <IconeTreino nome="avancar" />
      </IconButton>
    </Box>
  );
}
