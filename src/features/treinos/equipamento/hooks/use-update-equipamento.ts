import { useSWRConfig } from 'swr';

import { revalidateEndpoint } from 'src/utils/revalidate-endpoint';

import axios, { endpoints } from 'src/lib/axios';

import { useUploadEquipmentImage } from './use-upload-equipment-image';

import type { IEquipamento, EquipamentoCreateSchemaType } from '../types';

export const useUpdateEquipamento = () => {
  const { mutate } = useSWRConfig();
  const { uploadEquipmentImage } = useUploadEquipmentImage();

  const updateEquipamento = async (id: string, data: EquipamentoCreateSchemaType) => {
    try {
      console.log('[useUpdateEquipamento] - Dados recebidos:', data);

      let imageUrl = data.ImageUrl;

      // Se o ImageUrl é um File, faz upload primeiro
      if (data.ImageUrl instanceof File) {
        console.log('[useUpdateEquipamento] - Fazendo upload da imagem...');
        const uploadResult = await uploadEquipmentImage(data.ImageUrl, id);
        console.log('uploadResult', uploadResult);
        imageUrl = uploadResult.fileUrl; // Usa a URL retornada pelo upload
        console.log('[useUpdateEquipamento] - Upload concluído, imageUrl:', imageUrl);
      }

      // Prepara os dados para atualização, substituindo o File pela URL
      const updateData = {
        ...data,
        ImageUrl: imageUrl,
      };

      console.log('[useUpdateEquipamento] - Enviando dados para atualização:', updateData);

      const response = await axios.put<IEquipamento>(endpoints.equipamento.update(id), updateData);
      await mutate(revalidateEndpoint(endpoints.equipamento.list));

      return response.data;
    } catch (error) {
      console.error('[useUpdateEquipamento] - Erro ao atualizar equipamento:', error);
      throw error;
    }
  };

  return {
    updateEquipamento,
  };
};
