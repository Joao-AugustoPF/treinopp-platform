import { useSWRConfig } from 'swr';

import { revalidateEndpoint } from 'src/utils/revalidate-endpoint';

import axios, { endpoints } from 'src/lib/axios';

export const useDeleteEquipamento = () => {
  const { mutate } = useSWRConfig();

  const deleteEquipamento = async (id: string) => {
    await axios.delete(endpoints.equipamento.delete(id));
    await mutate(revalidateEndpoint(endpoints.equipamento.list));
  };

  return {
    deleteEquipamento,
  };
};
