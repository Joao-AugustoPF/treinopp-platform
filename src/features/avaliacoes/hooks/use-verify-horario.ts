import { useSWRConfig } from 'swr';

import { revalidateEndpoint } from 'src/utils/revalidate-endpoint';

import axios, { endpoints } from 'src/lib/axios';

export const useVerifyHorario = (treinadorId: string) => {
  const { mutate } = useSWRConfig();

  const verifyHorario = async (data: any) => {
    try {
      const response = await axios.post<any>(endpoints.avaliacao.validarHorario(treinadorId), data);
      await mutate(revalidateEndpoint(endpoints.avaliacao.validarHorario(treinadorId)));
      return {
        status: response.status,
        data: response.data,
        message: response.data?.message,
        conflicts: response.data?.conflicts,
      };
    } catch (error: any) {
      // Se for um erro de conflito (409), retornar os dados do erro
      if (error.response?.status === 409) {
        return {
          status: error.response.status,
          data: error.response.data,
          message: error.response.data?.message,
          conflicts: error.response.data?.conflicts,
        };
      }
      // Para outros erros, lançar a exceção
      throw error;
    }
  };

  return {
    verifyHorario,
  };
};
