import type { ReactNode } from 'react';

import { Box, Button, IconButton, Typography } from '@mui/material';

import { IconeTreino } from './icone';

export const linkCatalogo = {
  color: '#1559bb',
  fontSize: 14,
  fontWeight: 550,
  gap: 0.5,
  px: 0,
  '[data-color-scheme="dark"] &': { color: '#92c4ff' },
};

export const botaoPrincipal = {
  minHeight: 44,
  px: 2.125,
  color: '#fff',
  bgcolor: '#1c5ebe',
  borderRadius: '10px',
  fontSize: 14,
  fontWeight: 700,
  boxShadow: '0 2px 3px #163d7414',
  '&:hover': { bgcolor: '#104a9d' },
};

export function TituloCatalogo({
  titulo,
  total,
  acao,
  acaoCurta,
  onNovo,
  semMargem = false,
}: {
  titulo: string;
  total?: number;
  acao: string;
  acaoCurta?: string;
  semMargem?: boolean;
  onNovo?: () => void;
}) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 1.5,
        mt: { xs: 2.5, md: 3.5 },
        mb: semMargem ? 0 : 2.75,
      }}
    >
      <Typography
        component="h1"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          fontSize: { xs: 24, md: 30 },
          fontWeight: 800,
          lineHeight: 1.25,
          letterSpacing: '-1px',
        }}
      >
        {titulo}
        {total != null && (
          <Box
            component="span"
            sx={{
              fontSize: 14,
              fontWeight: 600,
              bgcolor: 'action.hover',
              color: 'text.secondary',
              px: 1.125,
              py: 0.5,
              borderRadius: '8px',
              letterSpacing: 0,
            }}
          >
            {total}
          </Box>
        )}
      </Typography>
      {onNovo && (
        <Button
          variant="contained"
          sx={botaoPrincipal}
          onClick={onNovo}
          aria-label={acao}
          startIcon={<IconeTreino nome="adicionar" width={20} />}
        >
          {acaoCurta ? (
            <>
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                {acao}
              </Box>
              <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
                {acaoCurta}
              </Box>
            </>
          ) : (
            acao
          )}
        </Button>
      )}
    </Box>
  );
}

export type Visualizacao = 'grade' | 'lista';

export function AlternarVisualizacao({
  valor,
  onChange,
}: {
  valor: Visualizacao;
  onChange: (v: Visualizacao) => void;
}) {
  return (
    <Box
      role="group"
      aria-label="Visualização"
      sx={{
        display: 'inline-flex',
        gap: '3px',
        border: 1,
        borderColor: 'divider',
        p: '3px',
        borderRadius: '10px',
      }}
    >
      {(['grade', 'lista'] as const).map((modo) => (
        <IconButton
          key={modo}
          aria-label={modo === 'grade' ? 'Ver em grade' : 'Ver em lista'}
          aria-pressed={valor === modo}
          onClick={() => onChange(modo)}
          sx={{
            width: 36,
            height: 36,
            borderRadius: '7px',
            ...(valor === modo && {
              color: '#1559bb',
              bgcolor: '#eaf2ff',
              '&:hover': { bgcolor: '#deebff' },
              '[data-color-scheme="dark"] &': { color: '#a9d5ff', bgcolor: '#283f5d' },
            }),
          }}
        >
          <IconeTreino nome={modo} />
        </IconButton>
      ))}
    </Box>
  );
}

export function GradeCatalogo({ children, valor }: { children: ReactNode; valor: Visualizacao }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: valor === 'grade' ? '21px' : 1.5,
        minWidth: 0,
        gridTemplateColumns:
          valor === 'grade'
            ? 'repeat(auto-fill, minmax(min(100%, max(264px, 30%)), 1fr))'
            : 'minmax(0,1fr)',
      }}
    >
      {children}
    </Box>
  );
}
