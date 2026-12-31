'use client';

import { useState } from 'react';

import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

export function WorkspaceRelease() {
  const { account, checkUserSession } = useAuthContext();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function copyId() {
    if (!account) return;
    try {
      await navigator.clipboard.writeText(String(account.id));
      setMessage('Número da conta copiado.');
    } catch {
      setMessage('Selecione o número da conta para copiar.');
    }
  }

  async function refresh() {
    setBusy(true);
    setMessage('');
    try {
      await checkUserSession();
      setMessage('Ainda aguardando a liberação.');
    } finally {
      setBusy(false);
    }
  }

  if (!account) return null;
  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
        Envie o número da conta à equipe TreinOPP para liberar sua academia ou espaço de personal.
      </Typography>
      <Stack
        direction="row"
        sx={{
          alignItems: 'center',
          justifyContent: 'space-between',
          bgcolor: 'background.neutral',
          borderRadius: 1.5,
          p: 2,
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere', userSelect: 'all' }}>
          Conta #{account.id}
        </Typography>
        <Button size="small" onClick={copyId} startIcon={<Iconify icon="solar:copy-bold" />}>
          Copiar número
        </Button>
      </Stack>
      {message && (
        <Typography role="status" variant="body2">
          {message}
        </Typography>
      )}
      <Button variant="contained" size="large" loading={busy} onClick={refresh}>
        Verificar liberação
      </Button>
    </Stack>
  );
}
