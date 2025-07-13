import { useSWRConfig } from 'swr';

import { revalidateEndpoint } from 'src/utils/revalidate-endpoint';

import axios, { endpoints } from 'src/lib/axios';

import type { ITreino, TreinoCreateSchemaType } from '../types';

export const useUpdateTreino = () => {
  const { mutate } = useSWRConfig();

  const updateTreino = async (id: string, data: TreinoCreateSchemaType) => {
    const response = await axios.put<ITreino>(endpoints.treino.update(id), data);

    await mutate(revalidateEndpoint(endpoints.treino.list));

    return response.data;
  };

  return {
    updateTreino,
  };
};
