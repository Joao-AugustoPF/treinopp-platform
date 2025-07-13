'use client';

import { AulaListView } from 'src/features/aulas/sections/view/aula-list-view';
import { RoleBasedGuard, TeamBasedGuard } from 'src/auth/guard';
import { useAuthContext } from 'src/auth/hooks';
import { useSettingsContext } from 'src/components/settings';

// ----------------------------------------------------------------------

export default function Page() {
  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'TRAINER', 'SUPPORT']} sx={{ py: 10 }}>
      <AulaListView />
    </TeamBasedGuard>
  );
}
