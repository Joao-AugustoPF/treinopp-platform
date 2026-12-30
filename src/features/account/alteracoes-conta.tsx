'use client';

import type { LinkProps } from 'next/link';

import { useEffect, useContext, createContext } from 'react';

import { Box, Stack, Alert, Button, Typography } from '@mui/material';

import { Iconify } from 'src/components/iconify';

import { ErroGestao } from '../academias/gestao-campos';

export type Situacao = 'salvando' | 'pendente' | 'limpo';
export type NavegacaoConta = (destino: string) => LinkProps['onNavigate'];
export const EdicaoConta = createContext<{
  atualizar: (situacao: Situacao) => void;
  aoNavegar: NavegacaoConta;
} | null>(null);

function useProtegerEdicao(pendente: boolean, ocupado: boolean) {
  const atualizar = useContext(EdicaoConta)?.atualizar;
  useEffect(() => {
    if (!pendente && !ocupado) return undefined;
    atualizar?.(ocupado ? 'salvando' : 'pendente');
    const confirmar = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener('beforeunload', confirmar);
    return () => {
      atualizar?.('limpo');
      window.removeEventListener('beforeunload', confirmar);
    };
  }, [pendente, ocupado, atualizar]);
}

type Props = {
  pendente: boolean;
  ocupado: boolean;
  sucesso: string | false;
  erro: unknown;
  desfazer: () => void;
  rotulo?: string;
};

export function AcoesConta({
  pendente,
  ocupado,
  sucesso,
  erro,
  desfazer,
  rotulo = 'Salvar alterações',
}: Props) {
  useProtegerEdicao(pendente, ocupado);
  return (
    <Stack
      spacing={1.5}
      sx={{
        mt: 2.5,
        ...(pendente && {
          '@media (min-height: 600px)': {
            position: 'sticky',
            bottom: 'max(8px,env(safe-area-inset-bottom))',
            zIndex: 12,
            borderRadius: 2,
            bgcolor: 'background.paper',
            boxShadow: 8,
            border: 1,
            borderColor: 'divider',
            p: { xs: 1.25, sm: 1.75 },
          },
        }),
      }}
    >
      <ErroGestao error={erro} />
      {sucesso && !pendente && !erro && <Alert severity="success">{sucesso}</Alert>}
      <Stack
        direction="row"
        sx={{ alignItems: 'center', justifyContent: 'flex-end', gap: 1, flexWrap: 'wrap' }}
      >
        {pendente && (
          <>
            <Box
              sx={{
                flexGrow: 1,
                minWidth: { xs: '100%', sm: 0 },
                display: 'flex',
                alignItems: 'center',
                gap: 1,
              }}
            >
              <Iconify icon="solar:clock-circle-bold-duotone" sx={{ color: 'warning.main' }} />
              <Typography variant="body2" role="status">
                Alterações não salvas
              </Typography>
            </Box>
            <Button onClick={desfazer} type="button" disabled={ocupado}>
              Desfazer
            </Button>
          </>
        )}
        <Button
          type="submit"
          loading={ocupado}
          variant="contained"
          color="primary"
          disabled={!pendente}
        >
          {rotulo}
        </Button>
      </Stack>
    </Stack>
  );
}
