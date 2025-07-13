import { useSWRConfig } from 'swr';

import { toast } from 'src/components/snackbar';
import { endpoints } from 'src/lib/axios';
import { CONFIG } from 'src/global-config';

const JWT_STORAGE_KEY = 'jwt_access_token';

export function useUploadVideo() {
  const { mutate } = useSWRConfig();

  const uploadVideo = async (file: File, exerciseId: string) => {
    try {
      // Cria FormData para enviar o arquivo
      const formData = new FormData();
      formData.append('file', file);
      formData.append('exerciseId', exerciseId);

      // Obtém o token de autorização
      const token = sessionStorage.getItem(JWT_STORAGE_KEY);

      if (!token) {
        throw new Error('Token de autorização não encontrado');
      }

      // Usa fetch diretamente para evitar problemas com axios e FormData
      const response = await fetch(`${CONFIG.serverUrl}${endpoints.upload.video}`, {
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
      toast.success('Vídeo enviado com sucesso!');

      return data;
    } catch (error) {
      console.error('Erro ao fazer upload do vídeo:', error);
      toast.error('Erro ao enviar vídeo');
      throw error;
    }
  };

  const deleteVideo = async (fileId: string) => {
    try {
      // Obtém o token de autorização
      const token = sessionStorage.getItem(JWT_STORAGE_KEY);

      if (!token) {
        throw new Error('Token de autorização não encontrado');
      }

      // Usa fetch diretamente para deletar o arquivo
      const response = await fetch(
        `${CONFIG.serverUrl}${endpoints.upload.video}?fileId=${fileId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Erro ao deletar vídeo');
      }

      const data = await response.json();

      // Mostra toast de sucesso
      toast.success('Vídeo excluído com sucesso!');

      return data;
    } catch (error) {
      console.error('Erro ao deletar vídeo:', error);
      toast.error('Erro ao excluir vídeo');
      throw error;
    }
  };

  return {
    uploadVideo,
    deleteVideo,
  };
}
