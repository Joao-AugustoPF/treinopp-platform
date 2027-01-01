import { idValido } from 'src/features/atendimento/regras';
import { AtendimentoView } from 'src/features/atendimento/atendimento-view';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ alunoId?: string | string[]; conversaId?: string | string[] }>;
}) {
  const { alunoId, conversaId } = await searchParams;
  const aluno = idValido(typeof alunoId === 'string' ? alunoId : null);
  const conversa = idValido(typeof conversaId === 'string' ? conversaId : null);
  return (
    <AtendimentoView key={aluno + ':' + conversa} conversaInicial={conversa} alunoInicial={aluno} />
  );
}
