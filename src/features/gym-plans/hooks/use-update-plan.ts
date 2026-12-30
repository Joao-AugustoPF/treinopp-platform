import { useSWRConfig } from 'swr';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import { dadosPlano, salvarPlano } from '../dados-planos';
import { podeGerenciarPlanos, chavePlanoDaAcademia } from '../financeiro-regras';

import type { FormPlano } from '../types/plan';

export const useUpdatePlan = () => {
  const { selection, account, membership } = useAuthContext();
  const { mutate } = useSWRConfig();
  const updatePlan = async (id: string, data: FormPlano) => {
    const academia = academiaDoVinculo(selection, account, membership);
    if (!academia || !podeGerenciarPlanos(selection?.role) || !/^[1-9][0-9]*$/.test(id))
      throw new Error('Plano inválido.');
    await salvarPlano(academia, dadosPlano(data), id);
    await mutate((key) => chavePlanoDaAcademia(key, academia));
  };
  return { updatePlan };
};
