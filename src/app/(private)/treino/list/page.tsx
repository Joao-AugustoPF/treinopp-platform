import type { Metadata } from 'next';
import { TeamBasedGuard } from 'src/auth/guard';
import { TreinoListView } from 'src/features/treinos/treino/sections/view/treino-list-view';

// ----------------------------------------------------------------------

export const metadata: Metadata = { title: `Lista de treinos` };

export default function Page() {
  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'TRAINER', 'SUPPORT']} sx={{ py: 10 }}>
      <TreinoListView />
    </TeamBasedGuard>
  );
}
