import type { Metadata } from 'next';
import { TeamBasedGuard } from 'src/auth/guard';

import { CONFIG } from 'src/global-config';

// ----------------------------------------------------------------------

export const metadata: Metadata = { title: `Lista de treinos - ${CONFIG.appName}` };

export default function Page() {
  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'TRAINER', 'SUPPORT']} sx={{ py: 10 }}>
      Treino
    </TeamBasedGuard>
  );
}
