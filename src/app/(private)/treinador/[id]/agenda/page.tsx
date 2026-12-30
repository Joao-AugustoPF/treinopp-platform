import { TreinadorAgenda } from 'src/features/treinadores/treinador-agenda';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <TreinadorAgenda id={(await params).id} />;
}
