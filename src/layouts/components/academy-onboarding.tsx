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
import { WorkspaceRelease } from './workspace-release';

import type { MembershipAction } from './membership-dialog';

export function AcademyAccess({ children }: { children: React.ReactNode }) {
  const { account, membership, selectMembership } = useAuthContext();
  const [action, setAction] = useState<MembershipAction | null>(null);
  const [selectionError, setSelectionError] = useState('');
  if (membership) return <>{children}</>;
  const available = account?.vinculos ?? [];
  const released = !!account?.liberacoes?.length;

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2 }}>
      <Card sx={{ width: '100%', maxWidth: 520, p: { xs: 3, sm: 5 } }}>
        <Stack spacing={2.5}>
          <Logo isSingle={false} />
          <Typography variant="h4" component="h1">
            {available.length
              ? 'Selecionar espaço'
              : released
                ? 'Acesso liberado'
                : 'Aguardando liberação'}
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
          {released ? (
            <Button variant="contained" size="large" onClick={() => setAction('create')}>
              Criar espaço
            </Button>
          ) : (
            !available.length && <WorkspaceRelease />
          )}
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
