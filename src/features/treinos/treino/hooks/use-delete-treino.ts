import { useSWRConfig } from 'swr';

import { revalidateEndpoint } from 'src/utils/revalidate-endpoint';

import axios, { endpoints } from 'src/lib/axios';

export const useDeleteTreino = () => {
  const { mutate } = useSWRConfig();

  const deleteTreino = async (id: string) => {
    await axios.delete(endpoints.treino.delete(id));
    await mutate(revalidateEndpoint(endpoints.treino.list));
  };

  return {
    deleteTreino,
  };
};
