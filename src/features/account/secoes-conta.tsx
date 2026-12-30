import { Box, Card, Stack, Radio, RadioGroup, Typography } from '@mui/material';

import { Iconify } from 'src/components/iconify';

export function CartaoConta({
  titulo,
  descricao,
  icone,
  children,
}: {
  titulo: string;
  descricao?: string;
  icone: string;
  children: React.ReactNode;
}) {
  return (
    <Card component="section" sx={{ p: { xs: 2, sm: 3 }, minWidth: 0 }}>
      <Stack spacing={2.5}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Box
            sx={{
              display: 'grid',
              placeItems: 'center',
              height: 42,
              width: 42,
              flexShrink: 0,
              borderRadius: 1.5,
              bgcolor: 'action.hover',
              color: 'primary.main',
              '[data-color-scheme="dark"] &': { color: '#a9d5ff' },
            }}
          >
            <Iconify icon={icone} width={24} />
          </Box>
          <Box>
            <Typography component="h2" variant="h6">
              {titulo}
            </Typography>
            {descricao && (
              <Typography variant="body2" sx={{ mt: 0.25, color: 'text.secondary' }}>
                {descricao}
              </Typography>
            )}
          </Box>
        </Stack>
        {children}
      </Stack>
    </Card>
  );
}

type Escolha = { titulo: string; texto?: string; icone: string; valor: boolean };
export function EscolhaConta({
  titulo,
  valor,
  opcoes,
  mudar,
  disabled,
}: {
  titulo: string;
  valor: boolean;
  opcoes: [Escolha, Escolha];
  mudar: (valor: boolean) => void;
  disabled: boolean;
}) {
  return (
    <RadioGroup
      aria-label={titulo}
      value={String(valor)}
      onChange={(_, v) => mudar(v === 'true')}
      sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
        gap: 1.5,
      }}
    >
      {opcoes.map((item) => {
        const selecionado = valor === item.valor;
        return (
          <Box
            key={item.titulo}
            component="label"
            sx={{
              display: 'flex',
              gap: 1,
              alignItems: 'flex-start',
              border: 1,
              borderRadius: 1.5,
              cursor: disabled ? 'default' : 'pointer',
              p: 1.5,
              borderColor: selecionado ? 'primary.main' : 'divider',
              bgcolor: selecionado ? 'rgba(24, 103, 232, 0.07)' : undefined,
              '&:hover': { bgcolor: 'action.hover' },
              '&:has(:focus-visible)': { outline: 2, outlineOffset: 2 },
              '[data-color-scheme="dark"] &': { borderColor: selecionado ? '#80b9f7' : 'divider' },
            }}
          >
            <Box component="span" sx={{ minWidth: 0, flex: 1 }}>
              <Stack component="span" direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Iconify
                  icon={item.icone}
                  width={20}
                  sx={{
                    color: selecionado ? 'primary.main' : 'text.secondary',
                    '[data-color-scheme="dark"] &': {
                      color: selecionado ? '#a9d5ff' : 'text.secondary',
                    },
                  }}
                />
                <Typography component="span" variant="subtitle2">
                  {item.titulo}
                </Typography>
              </Stack>
              {item.texto && (
                <Typography
                  component="span"
                  variant="body2"
                  sx={{ display: 'block', mt: 0.75, color: 'text.secondary' }}
                >
                  {item.texto}
                </Typography>
              )}
            </Box>
            <Radio
              value={String(item.valor)}
              disabled={disabled}
              sx={{ p: 0, '[data-color-scheme="dark"] &.Mui-checked': { color: '#a9d5ff' } }}
              size="small"
            />
          </Box>
        );
      })}
    </RadioGroup>
  );
}
