import type { ReactNode } from 'react';

import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';

export function BarraIndicadores({ children, titulo }: { children: ReactNode; titulo: string }) {
  return (
    <Card>
      <Stack
        role="region"
        aria-label={titulo}
        sx={{
          containerType: 'inline-size',
        }}
      >
        <Stack
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
            '--indicador-circulo': '32px',
            '--indicador-icone': '20px',
            '--indicador-espaco': '6px',
            '--indicador-titulo': '14px',
            '--indicador-valor': '12px',
            '--indicador-padding': '4px',
            '& > :first-child': {
              bgcolor: 'background.neutral',
              '--indicador-valor': '16px',
              '--indicador-circulo': '40px',
            },
            '@container (width < 760px)': {
              '&& > *': { py: 1.25, px: 1.5, justifyContent: 'flex-start', gap: 1.25 },
              '& > :first-child': { gridColumn: '1 / -1' },
              '& > :first-child > :last-child': {
                flexDirection: 'row',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                flex: 1,
                flexWrap: 'wrap',
                gap: 1,
                '& > *': { m: 0 },
              },
              '& > :nth-child(odd):not(:first-child)': {
                borderLeft: '1px dashed',
                borderColor: 'divider',
              },
              '& > :nth-child(n+4)': { borderTop: '1px dashed', borderColor: 'divider' },
            },
            '@container (width < 320px)': {
              '&& > *': { px: 1, gap: 0.75 },
              '--indicador-circulo': '24px',
              '--indicador-icone': '16px',
              '--indicador-titulo': '13px',
            },
            '@container (min-width: 760px)': {
              gridTemplateColumns: 'repeat(5,minmax(0,1fr))',
              '& > *': { py: 2 },
              '& > :nth-child(n+3)': { borderLeft: '1px dashed', borderColor: 'divider' },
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
