'use client';

import { AccountGeneral } from 'src/features/account/sections/view/account-general';
import { RoleBasedGuard, TeamBasedGuard } from 'src/auth/guard';
import { useAuthContext } from 'src/auth/hooks';

// ----------------------------------------------------------------------

export default function Page() {
  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'SUPPORT', 'TRAINER']} sx={{ py: 10 }}>
      <AccountGeneral />
    </TeamBasedGuard>
  );
}
