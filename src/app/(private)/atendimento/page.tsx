import { idValido } from 'src/features/atendimento/regras';
import { AtendimentoView } from 'src/features/atendimento/atendimento-view';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ alunoId?: string | string[] }>;
}) {
  const { alunoId } = await searchParams;
  const aluno = idValido(typeof alunoId === 'string' ? alunoId : null);
  return <AtendimentoView key={aluno} alunoInicial={aluno} />;
}
