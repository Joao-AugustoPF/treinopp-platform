import type { Api } from 'src/lib/treinopp';

import { useRef, useState, useEffect } from 'react';

import { Box, Chip, Stack, Button, Tooltip, IconButton, Typography } from '@mui/material';

import { Iconify } from 'src/components/iconify';

export type Turno = Api['RespostaChatIA'] & { pedido: string; modelo: string };
export const titulos = { aulas: 'Próximas aulas', planos: 'Planos ativos' };

function Resposta({
  turno,
  usar,
  refazer,
  gravar,
  delegar,
  prepararAviso,
}: {
  turno: Turno;
  usar: (texto: string) => void;
  refazer: () => void;
  gravar?: (texto: string) => void;
  delegar: (texto: string) => void;
  prepararAviso?: (texto: string) => void;
}) {
  const [copiado, setCopiado] = useState('');
  async function copiar() {
    try {
      await navigator.clipboard.writeText(turno.resposta);
      setCopiado('Texto copiado.');
    } catch {
      setCopiado('Selecione o texto e copie manualmente.');
    }
  }
  return (
    <Stack spacing={2} sx={{ overflowWrap: 'anywhere' }}>
      <Box
        sx={{
          alignSelf: 'flex-end',
          maxWidth: '90%',
          borderRadius: 2,
          borderTopRightRadius: 3,
          py: 1.5,
          px: 2,
          color: 'common.white',
          bgcolor: 'primary.main',
          whiteSpace: 'pre-wrap',
          typography: 'body2',
        }}
      >
        {turno.pedido}
      </Box>
      <Stack spacing={1.25}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
          <Iconify icon="solar:stars-bold-duotone" width={24} sx={{ color: 'info.main' }} />
          <Typography variant="subtitle2">TreinOPP</Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {turno.modelo}
          </Typography>
        </Stack>
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.8 }}>
          {turno.resposta}
        </Typography>
        {turno.fontes.map((f) => (
          <Box
            component="details"
            key={f.fonte}
            sx={{ typography: 'caption', color: 'text.secondary' }}
          >
            <Box component="summary" sx={{ cursor: 'pointer', fontWeight: 600 }}>
              {titulos[f.fonte]} · {f.itens.length}{' '}
              {f.itens.length === 1 ? 'item consultado' : 'itens consultados'}
            </Box>
            {f.itens.length
              ? f.itens.map((item, i) => (
                  <Box key={i} sx={{ py: 0.5 }}>
                    {item}
                  </Box>
                ))
              : 'Nenhum item disponível.'}
          </Box>
        ))}
        <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
          <Tooltip title="Copiar texto">
            <IconButton size="small" aria-label="Copiar texto" onClick={() => void copiar()}>
              <Iconify icon="solar:copy-bold" width={18} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Editar pedido">
            <IconButton size="small" aria-label="Editar pedido" onClick={refazer}>
              <Iconify icon="solar:pen-2-linear" width={18} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Usar como base">
            <IconButton
              size="small"
              aria-label="Usar como base"
              onClick={() => usar(turno.resposta)}
            >
              <Iconify icon="solar:restart-bold" width={18} />
            </IconButton>
          </Tooltip>
          {gravar && (
            <Tooltip title="Salvar como resposta rápida">
              <IconButton
                size="small"
                aria-label="Salvar como resposta rápida"
                onClick={() => gravar(turno.resposta)}
              >
                <Iconify icon="solar:bookmark-linear" width={18} />
              </IconButton>
            </Tooltip>
          )}
          {prepararAviso && (
            <Tooltip title="Preparar aviso">
              <IconButton
                size="small"
                aria-label="Preparar aviso"
                onClick={() => prepararAviso(turno.resposta)}
              >
                <Iconify icon="solar:letter-bold" width={18} />
              </IconButton>
            </Tooltip>
          )}
          <Button
            size="small"
            color="primary"
            variant="soft"
            aria-label="Delegar a um agente"
            startIcon={<Iconify icon="solar:stars-bold-duotone" width={16} />}
            onClick={() => delegar(turno.resposta)}
          >
            Delegar
          </Button>
          {copiado && (
            <Typography role="status" variant="caption">
              {copiado}
            </Typography>
          )}
        </Stack>
      </Stack>
    </Stack>
  );
}

export function ConversaIA({
  turnos,
  pedido,
  usar,
  gravar,
  delegar,
  prepararAviso,
  parar,
}: {
  turnos: Turno[];
  pedido: string;
  usar: (texto: string) => void;
  gravar?: (texto: string) => void;
  delegar: (texto: string) => void;
  prepararAviso?: (texto: string) => void;
  parar: () => void;
}) {
  const historico = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = historico.current;
    if (!el) return undefined;
    el.scrollTop = el.scrollHeight;
    const ajuste = new ResizeObserver(() => {
      el.scrollTop = el.scrollHeight;
    });
    ajuste.observe(el);
    return () => ajuste.disconnect();
  }, [turnos.length, pedido]);
  return (
    <Stack
      ref={historico}
      role="log"
      aria-label="Histórico da conversa"
      tabIndex={0}
      spacing={3}
      sx={{
        minHeight: 264,
        maxHeight: { xs: '48dvh', md: '52dvh' },
        overflowY: 'auto',
        pr: 1,
        py: 1,
        scrollbarWidth: 'thin',
      }}
    >
      {turnos.map((turno, i) => (
        <Resposta
          key={i}
          turno={turno}
          usar={usar}
          refazer={() => usar(turno.pedido)}
          gravar={gravar}
          delegar={delegar}
          prepararAviso={prepararAviso}
        />
      ))}
      {pedido && (
        <Stack spacing={1.5}>
          <Typography
            variant="body2"
            sx={{ overflowWrap: 'anywhere', alignSelf: 'flex-end', whiteSpace: 'pre-wrap' }}
          >
            {pedido}
          </Typography>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Chip
              icon={<Iconify icon="solar:magic-stick-3-bold-duotone" />}
              label="Gerando…"
              color="info"
              variant="soft"
            />
            <Button size="small" onClick={parar}>
              Interromper
            </Button>
          </Stack>
        </Stack>
      )}
    </Stack>
  );
}
