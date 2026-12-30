'use client';

import { Suspense } from 'react';

import { Alert } from '@mui/material';

import { AlunoListView } from 'src/features/alunos/sections/view/aluno-list-view';

import { useAuthContext } from 'src/auth/hooks';
import { RoleBasedGuard } from 'src/auth/guard';

export default function Page() {
  const { selection, user, membership } = useAuthContext();
  return (
    <RoleBasedGuard
      hasContent
      currentRole={selection?.role ?? ''}
      acceptRoles={['OWNER', 'SUPPORT', 'TRAINER']}
      sx={{ py: 10 }}
    >
      {selection?.role === 'SUPPORT' && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Exibindo alunos da academia: {membership?.nome ?? user?.profile.tenantId}
        </Alert>
      )}
      <Suspense fallback={null}>
        <AlunoListView />
      </Suspense>
    </RoleBasedGuard>
  );
}
