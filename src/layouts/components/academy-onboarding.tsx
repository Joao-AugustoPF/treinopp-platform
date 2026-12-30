'use client';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';

import { Logo } from 'src/components/logo';

import { useAuthContext } from 'src/auth/hooks';
import { roleLabels, membershipRoles } from 'src/auth/session';

import { SignOutButton } from './sign-out-button';
import { MembershipDialog } from './membership-dialog';

import type { MembershipAction } from './membership-dialog';

export function AcademyAccess({ children }: { children: React.ReactNode }) {
  const { account, membership, selectMembership } = useAuthContext();
  const [action, setAction] = useState<MembershipAction | null>(null);
  const [selectionError, setSelectionError] = useState('');
  if (membership) return <>{children}</>;
  const available = account?.vinculos ?? [];

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2 }}>
      <Card sx={{ width: '100%', maxWidth: 520, p: { xs: 3, sm: 5 } }}>
        <Stack spacing={2.5}>
          <Logo isSingle={false} />
          <Typography variant="h4">
            {available.length ? 'Selecionar academia' : 'Seu primeiro espaço'}
          </Typography>
          <Typography color="text.secondary">
            {available.length
              ? 'Selecione um vínculo ativo para continuar.'
              : 'Crie uma academia ou um espaço de personal trainer, ou aceite um convite.'}
          </Typography>
          {selectionError && <Alert severity="error">{selectionError}</Alert>}
          {available.flatMap((item) =>
            membershipRoles(item).map((role) => (
              <Button
                key={item.academiaId + ':' + role}
                variant="outlined"
                sx={{ justifyContent: 'flex-start', textAlign: 'left', overflowWrap: 'anywhere' }}
                onClick={() => {
                  if (!selectMembership(item.academiaId, role)) {
                    setSelectionError('Não foi possível selecionar a academia. Tente novamente.');
                  }
                }}
              >
                {item.nome} · {item.tipo === 'personal' ? 'Personal trainer' : 'Academia'} ·{' '}
                {roleLabels[role]}
              </Button>
            ))
          )}
          <Button variant="contained" size="large" onClick={() => setAction('create')}>
            Criar espaço
          </Button>
          <Button variant="outlined" size="large" onClick={() => setAction('invite')}>
            Aceitar convite
          </Button>
          <SignOutButton />
        </Stack>
      </Card>
      <MembershipDialog action={action} onClose={() => setAction(null)} />
    </Box>
  );
}
