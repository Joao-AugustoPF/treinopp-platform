import { useSWRConfig } from 'swr';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import { dadosPlano, salvarPlano } from '../dados-planos';
import { podeGerenciarPlanos, chavePlanoDaAcademia } from '../financeiro-regras';

import type { FormPlano } from '../types/plan';

export const useCreatePlan = () => {
  const { selection, account, membership } = useAuthContext();
  const { mutate } = useSWRConfig();
  const createPlan = async (data: FormPlano) => {
    const academia = academiaDoVinculo(selection, account, membership);
    if (!academia || !podeGerenciarPlanos(selection?.role))
      throw new Error('Acesso ao plano restrito.');
    const result = await salvarPlano(academia, dadosPlano(data));
    await mutate((key) => chavePlanoDaAcademia(key, academia));
    return result;
  };
  return { createPlan };
};
