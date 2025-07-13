import { useSWRConfig } from 'swr';

import { toast } from 'src/components/snackbar';
import { endpoints } from 'src/lib/axios';
import { CONFIG } from 'src/global-config';

const JWT_STORAGE_KEY = 'jwt_access_token';

export function useUploadEquipmentImage() {
  const { mutate } = useSWRConfig();

  const uploadEquipmentImage = async (file: File, equipmentId: string) => {
    try {
      // Cria FormData para enviar o arquivo
      const formData = new FormData();
      formData.append('file', file);
      formData.append('equipmentId', equipmentId);

      // Obtém o token de autorização
      const token = sessionStorage.getItem(JWT_STORAGE_KEY);

      if (!token) {
        throw new Error('Token de autorização não encontrado');
      }

      // Usa fetch diretamente para evitar problemas com axios e FormData
      const response = await fetch(`${CONFIG.serverUrl}${endpoints.upload.equipment}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Erro ao fazer upload');
      }

      const data = await response.json();

      // Mostra toast de sucesso
      toast.success('Imagem do equipamento enviada com sucesso!');

      return data;
    } catch (error) {
      console.error('Erro ao fazer upload da imagem do equipamento:', error);
      toast.error('Erro ao enviar imagem do equipamento');
      throw error;
    }
  };

  const deleteEquipmentImage = async (fileId: string) => {
    try {
      // Obtém o token de autorização
      const token = sessionStorage.getItem(JWT_STORAGE_KEY);

      if (!token) {
        throw new Error('Token de autorização não encontrado');
      }

      const response = await fetch(
        `${CONFIG.serverUrl}${endpoints.upload.equipment}?fileId=${fileId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Erro ao excluir imagem do equipamento');
      }

      toast.success('Imagem do equipamento excluída com sucesso!');
    } catch (error) {
      console.error('Erro ao excluir imagem do equipamento:', error);
      toast.error('Erro ao excluir imagem do equipamento');
      throw error;
    }
  };

  return {
    uploadEquipmentImage,
    deleteEquipmentImage,
  };
}
