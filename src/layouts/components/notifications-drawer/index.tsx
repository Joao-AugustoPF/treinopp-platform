'use client';

import Link from 'next/link';
import { useState } from 'react';
import { m } from 'framer-motion';

import {
  Box,
  Tab,
  Tabs,
  Alert,
  Badge,
  Stack,
  Button,
  Drawer,
  SvgIcon,
  Tooltip,
  IconButton,
  Typography,
  CircularProgress,
} from '@mui/material';

import { erroComunicacao } from 'src/features/notificacoes/erros';
import { useAcoesCaixa } from 'src/features/notificacoes/acoes-caixa';
import { AvisoItem, AvisosVazios } from 'src/features/notificacoes/aviso-item';
import { useCaixaAvisos, usePaginaAvisos } from 'src/features/notificacoes/dados';

import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { varTap, varHover, transitionTap } from 'src/components/animate';

export function NotificationsDrawer() {
  const [aberto, setAberto] = useState(false);
  const [aba, setAba] = useState<'todos' | 'naoLidos'>('todos');
  const [pagina, setPagina] = useState(0);
  const caixa = useCaixaAvisos();
  const acoes = useAcoesCaixa();
  const naoLidas = caixa.data?.naoLidas;
  const total = aba === 'todos' ? caixa.data?.total : naoLidas;
  const paginaAtual = Math.min(pagina, Math.max(0, Math.ceil((total ?? 0) / 10) - 1));
  const paginaSolicitada = aba !== 'todos' || paginaAtual > 0;
  const lista = usePaginaAvisos(
    paginaAtual,
    10,
    '',
    '',
    aba === 'naoLidos' ? false : undefined,
    aberto && paginaSolicitada
  );
  const consulta = paginaSolicitada ? lista : caixa;

  return (
    <>
      <IconButton
        component={m.button}
        whileTap={varTap(0.96)}
        whileHover={varHover(1.04)}
        transition={transitionTap()}
        aria-label="Abrir notificações"
        onClick={() => setAberto(true)}
      >
        <Badge badgeContent={naoLidas} color="error">
          <SvgIcon>
            <path
              fill="currentColor"
              opacity="0.5"
              d="M18.75 9v.704c0 .845.24 1.671.692 2.374l1.108 1.723c1.011 1.574.239 3.713-1.52 4.21a25.794 25.794 0 0 1-14.06 0c-1.759-.497-2.531-2.636-1.52-4.21l1.108-1.723a4.393 4.393 0 0 0 .693-2.374V9c0-3.866 3.022-7 6.749-7s6.75 3.134 6.75 7"
            />
            <path
              fill="currentColor"
              d="M12.75 6a.75.75 0 0 0-1.5 0v4a.75.75 0 0 0 1.5 0zM7.243 18.545a5.002 5.002 0 0 0 9.513 0c-3.145.59-6.367.59-9.513 0"
            />
          </SvgIcon>
        </Badge>
      </IconButton>
      <Drawer
        anchor="right"
        open={aberto}
        onClose={() => setAberto(false)}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-modal': true,
            'aria-label': 'Notificações',
            sx: { width: 1, maxWidth: 420 },
          },
        }}
      >
        <Stack
          direction="row"
          sx={{ alignItems: 'center', flexWrap: 'wrap', px: 2.5, py: 2, minHeight: 68 }}
        >
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            Notificações
          </Typography>
          <Tooltip title="Marcar todas como lidas">
            <span>
              <IconButton
                color="primary"
                aria-label="Marcar todas como lidas"
                disabled={!naoLidas || acoes.ocupado}
                onClick={acoes.lerTodas}
              >
                <Iconify icon="eva:done-all-fill" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Limpar caixa">
            <span>
              <IconButton
                aria-label="Limpar caixa"
                disabled={!caixa.data?.total || acoes.ocupado}
                onClick={() => acoes.escolher('todos')}
              >
                <Iconify icon="solar:trash-bin-trash-bold" />
              </IconButton>
            </span>
          </Tooltip>
          <IconButton aria-label="Fechar" onClick={() => setAberto(false)}>
            <Iconify icon="mingcute:close-line" />
          </IconButton>
        </Stack>
        <Tabs
          value={aba}
          onChange={(_, valor: 'todos' | 'naoLidos') => {
            setAba(valor);
            setPagina(0);
          }}
          variant="fullWidth"
        >
          <Tab value="todos" label={'Todos' + (caixa.data ? ' (' + caixa.data.total + ')' : '')} />
          <Tab
            value="naoLidos"
            label={'Não lidos' + (naoLidas !== undefined ? ' (' + naoLidas + ')' : '')}
          />
        </Tabs>
        {acoes.alerta}
        {consulta.isError && (
          <Alert
            severity="error"
            action={<Button onClick={() => consulta.refetch()}>Tentar</Button>}
          >
            {erroComunicacao(consulta.error)}
          </Alert>
        )}
        {consulta.isLoading && (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <CircularProgress size={24} />
          </Box>
        )}
        <Scrollbar>
          {consulta.data?.items.map((aviso) => (
            <AvisoItem
              key={aviso.id}
              aviso={aviso}
              ocupado={acoes.ocupado}
              aoLer={() => acoes.ler(aviso.id)}
              aoApagar={() => acoes.escolher(aviso.id)}
            />
          ))}
          {consulta.data && !consulta.data.items.length && <AvisosVazios />}
        </Scrollbar>
        <Stack direction="row" sx={{ justifyContent: 'space-between', px: 2 }}>
          <Button disabled={!paginaAtual} onClick={() => setPagina(paginaAtual - 1)}>
            Anterior
          </Button>
          <Button
            disabled={(paginaAtual + 1) * 10 >= (total ?? 0)}
            onClick={() => setPagina(paginaAtual + 1)}
          >
            Próxima
          </Button>
        </Stack>
        <Box sx={{ p: 1 }}>
          <Button
            component={Link}
            href="/notificacao/list/"
            fullWidth
            size="large"
            onClick={() => setAberto(false)}
          >
            Ver todas
          </Button>
        </Box>
        {acoes.dialogo}
      </Drawer>
    </>
  );
}
