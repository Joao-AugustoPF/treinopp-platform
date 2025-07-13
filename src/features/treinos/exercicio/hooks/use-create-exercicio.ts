import { useSWRConfig } from 'swr';

import { revalidateEndpoint } from 'src/utils/revalidate-endpoint';

import axios, { endpoints } from 'src/lib/axios';

import type { IEquipamento, EquipamentoCreateSchemaType } from '../types';

export const useCreateExercicio = () => {
  const { mutate } = useSWRConfig();

  const createExercicio = async (data: EquipamentoCreateSchemaType) => {
    const response = await axios.post<IEquipamento>(endpoints.exercicio.create, data);
    await mutate(revalidateEndpoint(endpoints.exercicio.list));
    return response.data;
  };

  return {
    createExercicio,
  };
};
