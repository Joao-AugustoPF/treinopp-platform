import type { Selection } from '../../auth/session';

export function perfilKey(selection: Selection | null) {
  return selection
    ? (['perfil-proprio', selection.accountId, selection.academyId, selection.role] as const)
    : null;
}

export function fotoPerfilKey(selection: Selection | null, arquivoId: number | null | undefined) {
  if (!selection || !Number.isSafeInteger(arquivoId) || Number(arquivoId) <= 0) return null;
  return JSON.stringify([...perfilKey(selection)!, arquivoId]);
}
