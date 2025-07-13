'use client';

import { TeamBasedGuard } from 'src/auth/guard';
import { TreinadorAvaliacaoListView } from 'src/features/avaliacoes/sections';

export default function AvaliacoesPage() {
  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'TRAINER', 'SUPPORT']} sx={{ py: 10 }}>
      <TreinadorAvaliacaoListView />
    </TeamBasedGuard>
  );
}
