// O link temporário da API só pode apontar para o arquivo solicitado.
export function urlMidiaLocal(url: string, arquivoId: number) {
  if (!Number.isSafeInteger(arquivoId) || arquivoId <= 0) throw new Error('Arquivo inválido.');
  const match = /^\/midia\/([1-9]\d*)\?t=([A-Za-z0-9_-]{43})$/.exec(url);
  if (!match || match[1] !== String(arquivoId)) throw new Error('Link de mídia inválido.');
  return '/api/midia/' + match[1] + '/?t=' + match[2];
}
