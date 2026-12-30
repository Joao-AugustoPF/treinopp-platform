import { Box, Stack, Button, Tooltip, Typography } from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { Iconify } from 'src/components/iconify';

export function CabecalhoAtendimento({ automacoes = false }: { automacoes?: boolean }) {
  const destino = automacoes ? 'WhatsApp' : 'Automações';
  return (
    <Stack
      direction="row"
      sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5 }}
    >
      <Typography variant="h4" component="h1">
        {automacoes ? 'Automações' : 'WhatsApp'}
      </Typography>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Tooltip title={destino}>
          <Button
            aria-label={destino}
            sx={{
              minWidth: { xs: 40, sm: 64 },
              minHeight: 40,
              '& .MuiButton-startIcon': { mx: { xs: 0, sm: 1 } },
              '@media (min-width:360px) and (max-width:599px)': {
                '& .MuiButton-startIcon': { display: 'none' },
              },
            }}
            component={RouterLink}
            href={automacoes ? '/atendimento/configuracao/' : '/atendimento/automacao/'}
            startIcon={
              <Iconify
                icon={automacoes ? 'mingcute:whatsapp-fill' : 'solar:clock-circle-bold-duotone'}
              />
            }
          >
            <Box component="span" sx={{ '@media (max-width:359px)': { display: 'none' } }}>
              {destino}
            </Box>
          </Button>
        </Tooltip>
        <Button
          component={RouterLink}
          href="/atendimento/"
          aria-label="Conversas"
          sx={{
            minHeight: 40,
            '@media (min-width:360px) and (max-width:599px)': {
              '& .MuiButton-startIcon': { display: 'none' },
            },
            '@media (max-width:359px)': {
              minWidth: 40,
              px: 1,
              '& .MuiButton-startIcon': { mx: 0 },
              '& .nome-link': { display: 'none' },
            },
          }}
          variant="outlined"
          startIcon={<Iconify icon="solar:chat-round-dots-bold-duotone" />}
        >
          <span className="nome-link">Conversas</span>
        </Button>
      </Stack>
    </Stack>
  );
}
