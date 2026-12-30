import { useSWRConfig } from 'swr';

import { request, academyPath } from 'src/lib/treinopp';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import { podeGerenciarPlanos, chavePlanoDaAcademia } from '../financeiro-regras';

export const useDeletePlan = () => {
  const { selection, account, membership } = useAuthContext();
  const { mutate } = useSWRConfig();
  const deletePlan = async (id: string) => {
    const academia = academiaDoVinculo(selection, account, membership);
    if (!academia || !podeGerenciarPlanos(selection?.role) || !/^[1-9][0-9]*$/.test(id))
      throw new Error('Plano inválido.');
    await request(academyPath(academia, '/planos/' + id), { method: 'DELETE' });
    await mutate((key) => chavePlanoDaAcademia(key, academia));
  };
  const deletePlans = async (ids: string[]) => {
    if (!ids.length) throw new Error('Nenhum plano selecionado.');
    for (const id of ids) await deletePlan(id);
  };
  return { deletePlan, deletePlans };
};
