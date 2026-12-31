'use client';

import useSWR from 'swr';
import { useState } from 'react';

import { Alert, Stack, Button, Tooltip, Collapse, Typography, IconButton } from '@mui/material';

import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { mensagemFinanceira } from './erros';
import { consultarPagamentos } from './dados-financeiros';
import { podeEstornar, formatarInstanteNoFuso } from '../gym-plans/financeiro-regras';

export function HistoricoPagamentos({
  academia,
  mensalidade,
  papel,
  fuso,
  estornar,
}: {
  academia: string;
  mensalidade: number;
  papel: string;
  fuso: string;
  estornar: (id: number) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const { account } = useAuthContext();
  const { data, error, isLoading, mutate } = useSWR(
    aberto ? ['financeiro', academia, 'pagamentos', mensalidade, account?.id, papel] : null,
    () => consultarPagamentos(academia, mensalidade),
    { revalidateOnFocus: false }
  );
  return (
    <>
      <Tooltip title="Histórico de baixas">
        <IconButton
          sx={{ gridArea: 'historico' }}
          onClick={() => setAberto(!aberto)}
          aria-expanded={aberto}
          aria-label={aberto ? 'Ocultar histórico de baixas' : 'Histórico de baixas'}
        >
          <Iconify
            icon="solar:alt-arrow-down-linear"
            sx={{ transform: aberto ? 'rotate(180deg)' : 'none' }}
          />
        </IconButton>
      </Tooltip>
      <Collapse in={aberto} unmountOnExit sx={{ gridColumn: '1 / -1' }}>
        <Stack spacing={1}>
          {isLoading && <Typography variant="caption">Consultando baixas…</Typography>}
          {error && (
            <Alert severity="error" action={<Button onClick={() => mutate()}>Repetir</Button>}>
              {mensagemFinanceira(error)}
            </Alert>
          )}
          {data?.length === 0 && (
            <Typography variant="caption">Nenhuma baixa registrada.</Typography>
          )}
          {data?.map((p) => (
            <Stack
              key={p.id}
              spacing={0.5}
              sx={{ borderTop: 1, borderColor: 'divider', pt: 1, overflowWrap: 'anywhere' }}
            >
              <Typography variant="caption">
                {p.forma} · {formatarInstanteNoFuso(p.pagoEm, fuso)} · {p.origem}
                {p.baixadoPor ? ' · Responsável #' + p.baixadoPor : ''}
                {p.motivoBaixa ? ' · ' + p.motivoBaixa : ''}
              </Typography>
              {p.estornadoEm && (
                <Typography variant="caption">
                  Estornado em {formatarInstanteNoFuso(p.estornadoEm, fuso)}
                  {p.estornadoPor ? ' · Responsável #' + p.estornadoPor : ''}
                  {p.motivoEstorno ? ' · ' + p.motivoEstorno : ''}
                </Typography>
              )}
              {podeEstornar(p.origem, p.estornadoEm, papel) && (
                <Button
                  size="small"
                  color="error"
                  sx={{ alignSelf: 'flex-start' }}
                  onClick={() => estornar(p.id)}
                >
                  Estornar
                </Button>
              )}
            </Stack>
          ))}
        </Stack>
      </Collapse>
    </>
  );
}
