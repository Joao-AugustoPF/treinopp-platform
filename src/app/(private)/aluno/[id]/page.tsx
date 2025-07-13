import { TeamBasedGuard } from 'src/auth/guard';
import { AlunoDetailsView } from 'src/features/alunos/sections/view/aluno-details-view';

type AlunoDetailsPageProps = {
  params: {
    id: string;
  };
};

export const dynamic = 'force-dynamic';

export default function AlunoDetailsPage({ params }: AlunoDetailsPageProps) {
  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'TRAINER', 'SUPPORT']} sx={{ py: 10 }}>
      <AlunoDetailsView id={params.id} />
    </TeamBasedGuard>
  );
}
