'use client';

import { Box, Card, Alert, Stack, Divider, ButtonBase, Typography } from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { DashboardContent } from 'src/layouts/dashboard';

import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { Distribuicao } from './distribuicao';
import { CanalWhatsApp } from './canal-whatsapp';
import { CabecalhoAtendimento } from './cabecalho';
import { RespostasRapidas } from './respostas-rapidas';
import { provedores, useAssistente } from '../inteligencia/dados';

export function CanaisView() {
  const { account, selection } = useAuthContext();
  if (!account || selection?.role !== 'OWNER')
    return (
      <DashboardContent>
        <Alert severity="warning">Acesso exclusivo do proprietário.</Alert>
      </DashboardContent>
    );

  const contexto = {
    conta: String(account.id),
    academia: String(selection.academyId),
    papel: selection.role,
  };
  return (
    <DashboardContent>
      <Stack
        spacing={{ xs: 2, sm: 3 }}
        key={[contexto.conta, contexto.academia, contexto.papel].join(':')}
      >
        <CabecalhoAtendimento />
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.1fr) minmax(0, 1fr)' },
            gap: { xs: 2, sm: 3 },
          }}
        >
          <Card sx={{ display: 'flex', flexDirection: 'column' }}>
            <CanalWhatsApp {...contexto} />
            <Divider sx={{ borderStyle: 'dashed' }} />
            <AtalhoAssistente />
          </Card>
          <Distribuicao {...contexto} />
        </Box>
        <RespostasRapidas {...contexto} />
      </Stack>
    </DashboardContent>
  );
}

function AtalhoAssistente() {
  const { data, error } = useAssistente();
  const situacao = error
    ? 'Falha ao consultar'
    : !data
      ? 'Consultando…'
      : data.respostasLiberadas
        ? provedores[data.provedor] + (data.aoAbrir ? ' · Ao abrir a conversa' : ' · Sob demanda')
        : 'Desativadas';

  return (
    <ButtonBase
      component={RouterLink}
      href="/inteligencia/"
      sx={{
        width: 1,
        px: { xs: 2, sm: 3 },
        py: 2.25,
        gap: 1.5,
        textAlign: 'left',
        '&:hover': { bgcolor: 'action.hover' },
        '&.Mui-focusVisible': {
          outline: '2px solid',
          outlineOffset: -3,
          outlineColor: 'primary.main',
        },
      }}
    >
      <Iconify icon="solar:stars-bold-duotone" width={26} sx={{ color: 'secondary.main' }} />
      <Box component="span" sx={{ flex: 1 }}>
        <Typography component="span" variant="subtitle2" sx={{ display: 'block' }}>
          Respostas com IA
        </Typography>
        <Typography component="span" variant="body2" color="text.secondary">
          {situacao}
        </Typography>
      </Box>
      <Iconify icon="solar:alt-arrow-right-linear" sx={{ color: 'text.secondary' }} />
    </ButtonBase>
  );
}
