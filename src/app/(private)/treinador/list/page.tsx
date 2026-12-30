'use client';

import { TreinadoresLista } from 'src/features/treinadores/treinador-cadastro';

import { RoleBasedGuard } from 'src/auth/guard';
import { useAuthContext } from 'src/auth/hooks';

export default function Page() {
  const { user } = useAuthContext();
  return (
    <RoleBasedGuard
      hasContent
      currentRole={user?.profile.role || ''}
      acceptRoles={['OWNER', 'SUPPORT']}
      sx={{ py: 10 }}
    >
      <TreinadoresLista />
    </RoleBasedGuard>
  );
}
