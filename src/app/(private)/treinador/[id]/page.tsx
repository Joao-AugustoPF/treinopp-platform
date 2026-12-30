import { TreinadorPerfil } from 'src/features/treinadores/treinador-cadastro';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <TreinadorPerfil id={(await params).id} />;
}
