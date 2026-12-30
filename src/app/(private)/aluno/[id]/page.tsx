import { AlunoDetailsView } from 'src/features/alunos/sections/view/aluno-details-view';

type AlunoDetailsPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export const dynamic = 'force-dynamic';

export default async function AlunoDetailsPage({ params }: AlunoDetailsPageProps) {
  return <AlunoDetailsView id={(await params).id} />;
}
