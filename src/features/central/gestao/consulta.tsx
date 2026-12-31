import useSWR from 'swr';

import { Alert, Stack, Button, Pagination, Typography } from '@mui/material';

import { request, academyPath, errorMessage } from 'src/lib/treinopp';

import { useAuthContext } from 'src/auth/hooks';

export function useCentral<T>(caminho: string | null, unidades?: number[]) {
  const { selection } = useAuthContext();
  const key =
    selection && caminho
      ? ([
          'central',
          selection.accountId,
          selection.academyId,
          selection.role,
          caminho,
          unidades,
        ] as const)
      : null;
  return useSWR(key, ([, , id, , rota]) => request<T>(academyPath(id, '/central' + rota)), {
    shouldRetryOnError: false,
    dedupingInterval: 0,
  });
}

export function Erro({ erro, repetir }: { erro: unknown; repetir: () => void }) {
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" onClick={() => repetir()}>
          Tentar novamente
        </Button>
      }
    >
      {errorMessage(erro)}
    </Alert>
  );
}

export function Paginas({
  total,
  page,
  mudar,
}: {
  total: number;
  page: number;
  mudar: (v: number) => void;
}) {
  if (total <= 10 && !page) return null;
  return (
    <Stack
      direction="row"
      sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, p: 2 }}
    >
      <Typography variant="body2" color="text.secondary">
        {total} registros
      </Typography>
      <Pagination
        count={Math.max(1, Math.ceil(total / 10))}
        page={page + 1}
        size="small"
        siblingCount={0}
        onChange={(_, v) => mudar(v - 1)}
        getItemAriaLabel={(tipo, n) =>
          tipo === 'previous'
            ? 'Página anterior'
            : tipo === 'next'
              ? 'Próxima página'
              : 'Página ' + n
        }
      />
    </Stack>
  );
}
