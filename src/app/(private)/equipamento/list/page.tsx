import type { Metadata } from 'next';
import { TeamBasedGuard } from 'src/auth/guard';
import { EquipamentoListView } from 'src/features/treinos/equipamento/sections/view/equipamento-list-view';

// ----------------------------------------------------------------------

export const metadata: Metadata = { title: `Lista de equipamentos` };

export default function Page() {
  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'TRAINER', 'SUPPORT']} sx={{ py: 10 }}>
      <EquipamentoListView />
    </TeamBasedGuard>
  );
}
