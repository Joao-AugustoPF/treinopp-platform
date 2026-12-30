import { TreinadorAvaliacoes } from 'src/features/treinadores/treinador-avaliacoes';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <TreinadorAvaliacoes id={(await params).id} />;
}
