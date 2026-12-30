'use client';

import useSWR from 'swr';
import { useState } from 'react';

import { Alert, Stack, Button, Collapse, Typography } from '@mui/material';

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
    <Stack sx={{ mt: 2 }}>
      <Button
        size="small"
        sx={{ alignSelf: 'flex-start' }}
        onClick={() => setAberto(!aberto)}
        aria-expanded={aberto}
      >
        {aberto ? 'Ocultar histórico de baixas' : 'Histórico de baixas'}
      </Button>
      <Collapse in={aberto} unmountOnExit>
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
    </Stack>
  );
}
