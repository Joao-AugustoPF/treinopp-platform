import { useState } from 'react';

import { Box, Stack, Button, IconButton, Typography } from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { CONFIG } from 'src/global-config';
import { useCaixaAvisos } from 'src/features/notificacoes/dados';

import { Iconify } from 'src/components/iconify';

import { AppWelcome } from '../app-welcome';
import { saudacao, dashboardRoutes } from '../dashboard-data';

import type { Destaque } from '../dashboard-data';

export function CabecalhoDoDia({ now, fuso, nome }: { now: number; fuso?: string; nome?: string }) {
  const avisos = useCaixaAvisos();
  const total = avisos.error ? undefined : avisos.data?.naoLidas;
  return (
    <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
      <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        <Typography variant="h4" component="h1">
          {saudacao(now, fuso, nome)}
        </Typography>
        {fuso && (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ '&:first-letter': { textTransform: 'uppercase' } }}
          >
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
              {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: fuso }).format(now)}
            </Box>
            <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
              {new Intl.DateTimeFormat('pt-BR', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                timeZone: fuso,
              }).format(now)}
            </Box>
          </Typography>
        )}
      </Box>
      <Button
        component={RouterLink}
        href={dashboardRoutes.notifications}
        variant="soft"
        color={total ? 'primary' : 'inherit'}
        startIcon={<Iconify icon="solar:bell-bing-bold-duotone" />}
        sx={{
          flexShrink: 0,
          maxWidth: '46%',
          textAlign: 'left',
          fontSize: { xs: 12, sm: 14 },
          px: { xs: 1, sm: 1.5 },
        }}
      >
        {total === undefined
          ? 'Ver avisos'
          : !total
            ? 'Avisos em dia'
            : total === 1
              ? '1 novo aviso'
              : total + ' novos avisos'}
      </Button>
    </Stack>
  );
}

export function Destaques({ itens }: { itens: Destaque[] }) {
  const [selecionado, selecionar] = useState<string>();
  const indice = Math.max(
    0,
    itens.findIndex((item) => item.href === selecionado)
  );
  const item = itens[indice];
  if (!item) return null;
  const mover = (passo: number) =>
    selecionar(itens[(indice + passo + itens.length) % itens.length].href);

  return (
    <Box component="section" aria-label="Destaques do dia" sx={{ position: 'relative', height: 1 }}>
      <AppWelcome
        aria-live="polite"
        title={item.titulo}
        description={item.texto}
        action={
          <Stack
            direction="row"
            sx={{
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              width: 1,
              flexWrap: 'wrap',
            }}
          >
            <Button
              component={RouterLink}
              href={item.href}
              color="inherit"
              variant="contained"
              sx={{
                bgcolor: 'common.white',
                color: '#12325f',
                fontSize: { xs: 12, sm: 14 },
                px: { xs: 1.25, sm: 1.75 },
                '&:hover': { bgcolor: '#e1f3ff' },
                '&:focus-visible': { outline: '3px solid #4edaff', outlineOffset: 3 },
              }}
              endIcon={<Iconify icon="solar:arrow-right-linear" />}
            >
              {item.acao}
            </Button>
            {itens.length > 1 && (
              <Stack
                direction="row"
                spacing={0.25}
                sx={{
                  alignItems: 'center',
                  flexShrink: 0,
                  color: 'common.white',
                  borderRadius: 5,
                  bgcolor: 'rgba(2,17,44,.74)',
                  p: 0.25,
                  '& .MuiIconButton-root': {
                    width: 36,
                    height: 36,
                    '&:focus-visible': { outline: '2px solid #4edaff' },
                  },
                }}
              >
                <IconButton
                  color="inherit"
                  aria-label="Destaque anterior"
                  onClick={() => mover(-1)}
                >
                  <Iconify icon="solar:alt-arrow-left-linear" width={18} />
                </IconButton>
                <Typography variant="caption" sx={{ fontWeight: 600 }}>
                  {indice + 1} / {itens.length}
                </Typography>
                <IconButton color="inherit" aria-label="Próximo destaque" onClick={() => mover(1)}>
                  <Iconify icon="solar:alt-arrow-right-linear" width={18} />
                </IconButton>
              </Stack>
            )}
          </Stack>
        }
        sx={{
          minHeight: { xs: 266, sm: 248 },
          height: 1,
          border: 0,
          overflow: 'hidden',
          color: 'common.white',
          bgcolor: '#071d3e',
          borderRadius: 2,
          px: { xs: 2, sm: 3 },
          pt: { xs: 8, sm: 6.5 },
          pb: 2.5,
          backgroundImage: `linear-gradient(90deg,#062151 0%,rgba(7,37,85,.91) 30%,rgba(5,24,57,.68) 51%,transparent 74%),url("${CONFIG.assetsDir}/assets/images/banners/destaque-academia.webp")`,
          backgroundSize: 'cover',
          backgroundPosition: { xs: '72% top', sm: 'center top' },
          '&:before': {
            content: '""',
            position: 'absolute',
            inset: 0,
            display: { sm: 'none' },
            background: 'linear-gradient(0deg,#061a3e 2%,rgba(6,26,62,.75) 42%,transparent 90%)',
          },
          '& > div': {
            position: 'relative',
            maxWidth: 1,
            alignSelf: 'stretch',
            justifyContent: 'center',
          },
          '& h4': {
            typography: { xs: 'h5', sm: 'h4' },
            maxWidth: { xs: '72%', sm: '64%' },
            lineHeight: 1.16,
            mb: 1,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          },
          '& p': {
            maxWidth: { xs: '94%', sm: '60%' },
            color: '#e3efff',
            fontSize: { xs: 13, sm: 14 },
            lineHeight: 1.5,
            mb: 2.25,
          },
        }}
      />
      <Stack
        direction="row"
        spacing={1}
        sx={{
          position: 'absolute',
          alignItems: 'center',
          top: 20,
          left: { xs: 16, sm: 24 },
          color: '#8eeaff',
        }}
      >
        <Box sx={{ height: 7, width: 7, borderRadius: '50%', bgcolor: 'currentColor' }} />
        <Typography variant="overline" sx={{ letterSpacing: 1.2, lineHeight: 1.6, fontSize: 11 }}>
          {item.tema}
        </Typography>
      </Stack>
    </Box>
  );
}
