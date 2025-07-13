import { useSWRConfig } from 'swr';

import { revalidateEndpoint } from 'src/utils/revalidate-endpoint';

import axios, { endpoints } from 'src/lib/axios';

import type { IEquipamento, EquipamentoCreateSchemaType } from '../types';

export const useUpdateExercicio = () => {
  const { mutate } = useSWRConfig();

  const updateExercicio = async (id: string, data: EquipamentoCreateSchemaType) => {
    const response = await axios.put<IEquipamento>(endpoints.exercicio.update(id), data);

    await mutate(revalidateEndpoint(endpoints.exercicio.list));

    return response.data;
  };

  return {
    updateExercicio,
  };
};
