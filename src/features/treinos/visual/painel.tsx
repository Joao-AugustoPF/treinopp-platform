import type { ReactNode } from 'react';

import { useId } from 'react';

import { Box, Drawer, IconButton, Typography } from '@mui/material';

import { IconeTreino } from './icone';

export function PainelTreino({
  titulo,
  children,
  acoes,
  onFechar,
  ocupado = false,
}: {
  titulo: string;
  children: ReactNode;
  acoes: ReactNode;
  onFechar: () => void;
  ocupado?: boolean;
}) {
  const id = useId();
  return (
    <Drawer
      open
      anchor="right"
      onClose={ocupado ? undefined : onFechar}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': id,
          sx: {
            width: 'min(100%, 492px)',
            bgcolor: 'background.paper',
            backgroundImage: 'none',
            overflow: 'hidden',
          },
        },
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: { xs: 2.5, sm: 3.5 },
          minHeight: { xs: 64, sm: 72 },
          flexShrink: 0,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Typography id={id} component="h2" variant="h6">
          {titulo}
        </Typography>
        <IconButton aria-label="Fechar" disabled={ocupado} onClick={onFechar}>
          <IconeTreino nome="fechar" width={21} />
        </IconButton>
      </Box>
      <Box
        sx={{
          flex: '1 1 auto',
          minHeight: 0,
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          px: { xs: 2.5, sm: 3.5 },
          py: { xs: 2, sm: 3 },
        }}
      >
        {children}
      </Box>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: { xs: 1, sm: 1.25 },
          px: { xs: 2, sm: 3.5 },
          pt: { xs: 1.5, sm: 2.5 },
          pb: { xs: 'max(12px, env(safe-area-inset-bottom))', sm: 2.5 },
          borderTop: 1,
          borderColor: 'divider',
          flexShrink: 0,
        }}
      >
        {acoes}
      </Box>
    </Drawer>
  );
}
