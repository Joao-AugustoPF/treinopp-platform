'use client';

import { AcademiaListView } from 'src/features/academias/academia/sections/view/academia-list-view';
import { RoleBasedGuard, TeamBasedGuard } from 'src/auth/guard';
import { useAuthContext } from 'src/auth/hooks';

// ----------------------------------------------------------------------

export default function Page() {
  const { user } = useAuthContext();
  const profile = user?.profile;

  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'SUPPORT']} sx={{ py: 10 }}>
      <AcademiaListView />
    </TeamBasedGuard>
  );
}
