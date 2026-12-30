import { urlMidiaLocal } from './midia';
import { request, academyPath } from './treinopp';

export async function buscarMidia(academiaId: number, arquivoId: number, signal?: AbortSignal) {
  if (!Number.isSafeInteger(arquivoId) || arquivoId <= 0) throw new Error('Arquivo inválido.');
  const { url } = await request<{ url: string }>(
    academyPath(academiaId, '/arquivos/' + arquivoId + '/link'),
    { signal }
  );
  return urlMidiaLocal(url, arquivoId);
}

export async function enviarImagem(academiaId: number, arquivo: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(arquivo.type)) {
    throw new Error('Escolha uma imagem JPEG, PNG ou WebP.');
  }
  if (!arquivo.size || arquivo.size > 10 * 1024 * 1024) {
    throw new Error('Escolha uma imagem de até 10 MB.');
  }
  const { id } = await request<{ id: number }>(academyPath(academiaId, '/arquivos'), {
    method: 'POST',
    body: arquivo,
  });
  return id;
}
