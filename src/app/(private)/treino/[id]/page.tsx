import type { Metadata } from 'next';

import { CONFIG } from 'src/global-config';
import { TreinoDetalheView } from 'src/features/treinos/treino-detalhe';

export const metadata: Metadata = { title: `Lista de treinos - ${CONFIG.appName}` };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <TreinoDetalheView id={(await params).id} />;
}
