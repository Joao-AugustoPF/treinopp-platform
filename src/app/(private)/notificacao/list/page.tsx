'use client';

import { NotificacaoListView } from 'src/features/notificacoes/sections';
import { RoleBasedGuard, TeamBasedGuard } from 'src/auth/guard';
import { useAuthContext } from 'src/auth/hooks';

// ----------------------------------------------------------------------

export default function NotificacoesPage() {
  const { user } = useAuthContext();
  const profile = user?.profile;

  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'TRAINER', 'SUPPORT']} sx={{ py: 10 }}>
      <NotificacaoListView />
    </TeamBasedGuard>
  );
}
