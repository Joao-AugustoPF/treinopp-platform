import type { Metadata } from 'next';
import { TeamBasedGuard } from 'src/auth/guard';
import { ExerciseListView } from 'src/features/treinos/exercicio/sections/view/exercicio-list-view';

// ----------------------------------------------------------------------

export const metadata: Metadata = { title: `Lista de exercícios` };

export default function Page() {
  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'TRAINER', 'SUPPORT']} sx={{ py: 10 }}>
      <ExerciseListView />
    </TeamBasedGuard>
  );
}
