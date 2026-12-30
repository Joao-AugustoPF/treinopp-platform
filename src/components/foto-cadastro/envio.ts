export function validarFotoCadastro(arquivo: Pick<File, 'type' | 'size'>): string | null {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type))
    return 'Escolha uma imagem JPEG, PNG ou WebP.';
  if (!arquivo.size || arquivo.size > 10 * 1024 * 1024) return 'Escolha uma imagem de até 10 MB.';
  return null;
}

export type FotoEnviada = { arquivo: File; id: number };

export async function salvarComFoto(
  foto: File | null | undefined,
  envio: { current: FotoEnviada | null },
  enviar: (arquivo: File) => Promise<number>,
  salvar: (fotoId: number | null | undefined) => Promise<void>
) {
  if (foto) {
    if (envio.current?.arquivo !== foto) {
      const id = await enviar(foto);
      if (!Number.isSafeInteger(id) || id < 1)
        throw new Error('O envio da foto retornou um identificador inválido. Tente novamente.');
      envio.current = { arquivo: foto, id };
    }
    await salvar(envio.current.id);
  } else {
    await salvar(foto);
  }
}
