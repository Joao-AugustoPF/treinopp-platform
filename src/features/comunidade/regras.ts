import type { Api } from '../../lib/treinopp';
import type { UserRole } from '../../auth/session';

export function podePublicar(papel?: UserRole | '') {
  return papel === 'OWNER' || papel === 'TRAINER';
}

export function permissoesPublicacao(
  papel: UserRole | '' | undefined,
  usuarioId: number,
  publicacao: Pick<Api['Publicacao'], 'autor' | 'criadoEm'>,
  agora = Date.now()
) {
  const autorizado =
    podePublicar(papel) && (papel === 'OWNER' || publicacao.autor.usuarioId === usuarioId);
  const idade = agora - Date.parse(publicacao.criadoEm);
  return { excluir: autorizado, editar: autorizado && idade >= 0 && idade <= 5 * 60 * 1000 };
}

export function textoPublicacao(conteudo: string) {
  const texto = conteudo.trim();
  if (Array.from(texto).length > 4000 || texto.includes('\0')) {
    throw new Error('Informe um texto válido de até 4.000 caracteres.');
  }
  return texto;
}

export function publicacaoValida(conteudo: string, midiaId: number | null) {
  const texto = textoPublicacao(conteudo);
  if (
    (midiaId !== null && (!Number.isSafeInteger(midiaId) || midiaId <= 0)) ||
    (!texto && midiaId === null)
  ) {
    throw new Error('Informe texto ou uma imagem válida.');
  }
  return { conteudo: texto, midiaId };
}
