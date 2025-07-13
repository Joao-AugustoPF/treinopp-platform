import { useSWRConfig } from 'swr';

import { revalidateEndpoint } from 'src/utils/revalidate-endpoint';

import axios, { endpoints } from 'src/lib/axios';

import { useUploadEquipmentImage } from './use-upload-equipment-image';

import type { IEquipamento, EquipamentoCreateSchemaType } from '../types';

export const useCreateEquipamento = () => {
  const { mutate } = useSWRConfig();
  const { uploadEquipmentImage } = useUploadEquipmentImage();

  const createEquipamento = async (data: EquipamentoCreateSchemaType) => {
    try {
      let imageUrl = data.ImageUrl;

      // Se o ImageUrl é um File, faz upload primeiro
      if (data.ImageUrl instanceof File) {
        console.log('[useCreateEquipamento] - Fazendo upload da imagem...');
        const uploadResult = await uploadEquipmentImage(data.ImageUrl, 'temp'); // Usa 'temp' como equipmentId temporário
        console.log('uploadResult', uploadResult);
        imageUrl = uploadResult.fileUrl; // Usa a URL retornada pelo upload
        console.log('[useCreateEquipamento] - Upload concluído, imageUrl:', imageUrl);
      }

      // Prepara os dados para criação, substituindo o File pela URL
      const createData = {
        ...data,
        ImageUrl: imageUrl,
      };

      console.log('[useCreateEquipamento] - Enviando dados para criação:', createData);

      const response = await axios.post<IEquipamento>(endpoints.equipamento.create, createData);
      await mutate(revalidateEndpoint(endpoints.equipamento.list));
      return response.data;
    } catch (error) {
      console.error('[useCreateEquipamento] - Erro ao criar equipamento:', error);
      throw error;
    }
  };

  return {
    createEquipamento,
  };
};
