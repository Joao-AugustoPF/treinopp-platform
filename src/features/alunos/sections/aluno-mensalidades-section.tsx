'use client';

import { useListMensalidades } from '../hooks/use-mensalidades';
import { MensalidadeControl } from './mensalidade-control';
import type { IAluno } from '../types/aluno';

// ----------------------------------------------------------------------

type Props = {
  aluno: IAluno;
  tenantId: string;
};

export function AlunoMensalidadesSection({ aluno, tenantId }: Props) {
  const { mensalidades, mutate: refreshMensalidades } = useListMensalidades(aluno.Id, tenantId);

  return (
    <MensalidadeControl
      aluno={aluno}
      mensalidades={mensalidades || []}
      onRefresh={refreshMensalidades}
    />
  );
}
