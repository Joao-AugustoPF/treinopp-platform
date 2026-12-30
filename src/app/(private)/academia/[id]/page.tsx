import { AcademiaDetalhe } from 'src/features/academias/academias-gestao';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <AcademiaDetalhe id={(await params).id} />;
}
