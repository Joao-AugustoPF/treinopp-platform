import type { Metadata } from 'next';

import { CONFIG } from 'src/global-config';
import { AccountNotifications } from 'src/features/account/sections/view/account-notifications';
import { TeamBasedGuard } from 'src/auth/guard';

export const metadata: Metadata = { title: `Minha Conta` };

export default async function Page() {
  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'SUPPORT', 'TRAINER']} sx={{ py: 10 }}>
      <AccountNotifications />
    </TeamBasedGuard>
  );
}
