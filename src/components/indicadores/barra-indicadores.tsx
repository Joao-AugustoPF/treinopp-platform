import type { ReactNode } from 'react';

import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';

export function BarraIndicadores({ children, titulo }: { children: ReactNode; titulo: string }) {
  return (
    <Card>
      <Stack
        role="region"
        aria-label={titulo}
        tabIndex={0}
        sx={{
          containerType: 'inline-size',
          overflowX: 'auto',
          '&:focus-visible': {
            outline: '2px solid',
            outlineColor: 'primary.main',
            outlineOffset: -2,
          },
        }}
      >
        <Stack
          sx={{
            py: 2,
            display: 'grid',
            gridAutoFlow: 'column',
            gridAutoColumns: 'minmax(140px, 1fr)',
            '--indicador-circulo': '32px',
            '--indicador-icone': '20px',
            '--indicador-espaco': '6px',
            '--indicador-titulo': '14px',
            '--indicador-valor': '12px',
            '--indicador-padding': '4px',
            '& > :not(:first-of-type)': {
              borderLeft: '1px dashed',
              borderColor: 'divider',
            },
            '@container (min-width: 760px)': {
              gridAutoFlow: 'row',
              gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
            },
            '@container (min-width: 1010px)': {
              '--indicador-circulo': '56px',
              '--indicador-icone': '32px',
              '--indicador-espaco': '20px',
              '--indicador-titulo': '16px',
              '--indicador-valor': '14px',
              '--indicador-padding': '12px',
            },
          }}
        >
          {children}
        </Stack>
      </Stack>
    </Card>
  );
}
