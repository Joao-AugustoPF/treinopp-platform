import useSWR from 'swr';

import { request, type Api, academyPath } from 'src/lib/treinopp';

import { useAuthContext } from 'src/auth/hooks';

export const provedores = { openai: 'ChatGPT', anthropic: 'Claude' };
export function useAssistente() {
  const { selection } = useAuthContext();
  const id = selection?.academyId;
  const url = id ? academyPath(id, '/ia/assistente') : '';
  const acesso = selection && ['OWNER', 'SUPPORT', 'TRAINER'].includes(selection.role);
  return useSWR(
    acesso && id ? ['assistente', selection.accountId, id, selection.role] : null,
    () => request<Api['AssistenteIA']>(url),
    { shouldRetryOnError: false }
  );
}
export function useRecursoIA<T>(rota: string, intervalo = 0) {
  const { selection } = useAuthContext();
  const base = selection ? academyPath(selection.academyId, rota) : '';
  const consulta = useSWR<T>(
    selection ? ['agentes', selection.accountId, selection.academyId, selection.role, rota] : null,
    () => request<T>(base),
    { refreshInterval: intervalo, shouldRetryOnError: false }
  );
  return { ...consulta, base };
}
