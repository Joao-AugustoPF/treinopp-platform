import type { Metadata } from 'next';

import { CONFIG } from 'src/global-config';
import { AvaliacaoEdicao } from 'src/features/treinadores/treinador-avaliacoes';

export const metadata: Metadata = { title: 'Reagendar avaliação | ' + CONFIG.appName };
export const dynamic = 'force-dynamic';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; avaliacaoId: string }>;
  searchParams: Promise<{ alunoId?: string | string[] }>;
}) {
  const query = await searchParams;
  return (
    <AvaliacaoEdicao
      id={(await params).id}
      avaliacaoId={(await params).avaliacaoId}
      alunoId={typeof query.alunoId === 'string' ? query.alunoId : undefined}
    />
  );
}
