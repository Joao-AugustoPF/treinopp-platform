import type { ReactNode } from 'react';

import { varAlpha } from 'minimal-shared/utils';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import CircularProgress from '@mui/material/CircularProgress';

import { Iconify } from 'src/components/iconify';

type Props = {
  titulo: string;
  icon: string;
  cor: string;
  percent: number;
  valor: ReactNode;
  descricao?: string;
};

export function Indicador({ titulo, icon, cor, percent, valor, descricao }: Props) {
  const rotulo = (
    <Typography
      variant="subtitle1"
      sx={{ fontSize: 'var(--indicador-titulo)' }}
      tabIndex={descricao ? 0 : undefined}
    >
      {titulo}
    </Typography>
  );

  return (
    <Box
      sx={{
        minWidth: 0,
        px: 'var(--indicador-padding)',
        gap: 'var(--indicador-espaco)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        '&:first-child .valor-indicador': { color: 'primary.main', fontWeight: 700 },
      }}
    >
      <Stack
        aria-hidden="true"
        sx={{
          flexShrink: 0,
          width: 'var(--indicador-circulo)',
          height: 'var(--indicador-circulo)',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          color: cor,
        }}
      >
        <Iconify
          icon={icon}
          width={32}
          sx={{
            width: 'var(--indicador-icone)',
            height: 'var(--indicador-icone)',
            position: 'absolute',
          }}
        />
        <CircularProgress
          size="var(--indicador-circulo)"
          thickness={2}
          value={percent}
          variant="determinate"
          sx={{
            color: 'inherit',
            opacity: 0.48,
          }}
        />
        <CircularProgress
          size="var(--indicador-circulo)"
          thickness={3}
          value={100}
          variant="determinate"
          sx={(theme) => ({
            top: 0,
            left: 0,
            position: 'absolute',
            opacity: 0.48,
            color: varAlpha(theme.vars.palette.grey['500Channel'], 0.16),
          })}
        />
      </Stack>
      <Stack spacing={0.5} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        {descricao ? (
          <Tooltip title={descricao} describeChild>
            {rotulo}
          </Tooltip>
        ) : (
          rotulo
        )}
        <Box
          component="span"
          className="valor-indicador"
          sx={{ color: 'text.secondary', typography: 'body2', fontSize: 'var(--indicador-valor)' }}
        >
          {valor}
        </Box>
      </Stack>
    </Box>
  );
}
