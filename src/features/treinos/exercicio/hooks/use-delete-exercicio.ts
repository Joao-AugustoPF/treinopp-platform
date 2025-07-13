import { useSWRConfig } from 'swr';

import { revalidateEndpoint } from 'src/utils/revalidate-endpoint';

import axios, { endpoints } from 'src/lib/axios';

export const useDeleteExercicio = () => {
  const { mutate } = useSWRConfig();

  const deleteExercicio = async (id: string) => {
    await axios.delete(endpoints.exercicio.delete(id));
    await mutate(revalidateEndpoint(endpoints.exercicio.list));
  };

  return {
    deleteExercicio,
  };
};
