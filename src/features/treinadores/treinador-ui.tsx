'use client';

import { Alert, Stack, Button, CircularProgress } from '@mui/material';

import { erroTreinadores } from './treinadores-regras';

export function EstadoDados({
  loading,
  error,
  retry,
}: {
  loading?: boolean;
  error?: unknown;
  retry?: () => void;
}) {
  if (loading)
    return (
      <Stack sx={{ alignItems: 'center', p: 4 }}>
        <CircularProgress />
      </Stack>
    );
  if (error)
    return (
      <Alert
        severity="error"
        action={
          retry && (
            <Button color="inherit" onClick={retry}>
              Tentar novamente
            </Button>
          )
        }
      >
        {erroTreinadores(error)}
      </Alert>
    );
  return null;
}
