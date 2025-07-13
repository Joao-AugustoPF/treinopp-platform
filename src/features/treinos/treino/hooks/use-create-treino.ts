import { useSWRConfig } from 'swr';

import { revalidateEndpoint } from 'src/utils/revalidate-endpoint';

import axios, { endpoints } from 'src/lib/axios';

import type { ITreino, TreinoCreateSchemaType } from '../types';

export const useCreateTreino = () => {
  const { mutate } = useSWRConfig();

  const createTreino = async (data: TreinoCreateSchemaType) => {
    const response = await axios.post<ITreino>(endpoints.treino.create, data);
    await mutate(revalidateEndpoint(endpoints.treino.list));
    return response.data;
  };

  return {
    createTreino,
  };
};
