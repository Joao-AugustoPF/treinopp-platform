'use client';

import useSWR, { useSWRConfig } from 'swr';

import { request, type Api, type Page, academyPath } from 'src/lib/treinopp';

import { useAuthContext } from 'src/auth/hooks';

import { consultaAulas, type AulaGrade } from '../aulas-dados';

export function useAulas(params: {
  page: number;
  limit: number;
  inicio: string;
  fim: string;
  q: string;
  tipo: string;
  status: string;
  treinadorId: number | null;
}) {
  const { selection, account } = useAuthContext();
  const id = selection?.academyId;
  const query = consultaAulas(
    params.page,
    params.limit,
    params.inicio,
    params.fim,
    params.q,
    params.tipo,
    params.status,
    params.treinadorId
  );
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    id && account && params.inicio && params.fim
      ? ['aulas', account.id, id, selection?.role, query]
      : null,
    () => request<Page<Api['Aula']>>(academyPath(id!, '/aulas') + '?' + query)
  );
  return {
    aulas: (data?.items ?? []).map((a): AulaGrade => ({ ...a, Id: a.id })),
    total: data?.total,
    error,
    isLoading,
    isValidating,
    mutate,
  };
}

export function useOpcoesAulas(
  recurso: 'alunos' | 'treinadores',
  busca: string,
  selecionado?: number,
  habilitado = true,
  somenteAtivos = true
) {
  const { selection, account } = useAuthContext();
  const id = selection?.academyId;
  const query = new URLSearchParams({
    page: '0',
    pageSize: '30',
    q: busca.trim(),
  });
  if (somenteAtivos) query.set('status', 'ativo');
  const consulta = query.toString();
  const { data, error, isLoading, mutate } = useSWR(
    habilitado && id && account
      ? ['aulas-opcoes', account.id, id, selection?.role, recurso, consulta]
      : null,
    () =>
      request<Page<Api['Treinador'] | Api['Aluno']>>(
        academyPath(id!, '/' + recurso) + '?' + consulta
      )
  );
  const escolhido = useSWR(
    id && account && selecionado
      ? ['aulas-opcao', account.id, id, selection?.role, recurso, selecionado]
      : null,
    () =>
      request<Api['Treinador'] | Api['Aluno']>(academyPath(id!, '/' + recurso + '/' + selecionado))
  );
  const items = data?.items ?? [];
  const options =
    escolhido.data && !items.some((item) => item.id === escolhido.data?.id)
      ? [escolhido.data, ...items]
      : items;
  return {
    options,
    total: data?.total,
    error: error ?? escolhido.error,
    isLoading,
    mutate: () => Promise.all([mutate(), escolhido.mutate()]),
  };
}

export function useReservasAula(aulaId: number | null, page: number, size: number) {
  const { selection, account } = useAuthContext();
  const id = selection?.academyId;
  const { data, error, isLoading, mutate } = useSWR(
    id && account && aulaId
      ? ['aulas-reservas', account.id, id, selection?.role, aulaId, page, size]
      : null,
    () =>
      request<Page<Api['Reserva']>>(
        academyPath(id!, '/aulas/' + aulaId + '/reservas') + '?page=' + page + '&pageSize=' + size
      )
  );
  return { data, error, isLoading, mutate };
}

export function useDetalheAula(aulaId: number | null) {
  const { selection, account } = useAuthContext();
  const id = selection?.academyId;
  return useSWR(
    id && account && aulaId ? ['aulas-detalhe', account.id, id, selection?.role, aulaId] : null,
    () => request<Api['Aula']>(academyPath(id!, '/aulas/' + aulaId))
  );
}

export function useAcoesAulas() {
  const { selection, account } = useAuthContext();
  const { mutate } = useSWRConfig();
  const id = selection?.academyId;
  const caminho = (path: string) => {
    if (!id) throw new Error('Selecione uma academia.');
    return academyPath(id, path);
  };
  const noEscopo = (key: unknown): key is [string, ...unknown[]] =>
    Array.isArray(key) &&
    typeof key[0] === 'string' &&
    key[1] === account?.id &&
    key[2] === id &&
    key[3] === selection?.role;
  const atualizar = () =>
    mutate(
      (key) =>
        noEscopo(key) &&
        [
          'aulas',
          'aulas-detalhe',
          'aulas-reservas',
          'aulas-locais',
          'aulas-espera',
          'aulas-central',
          'aulas-serie',
        ].includes(key[0])
    );
  return {
    atualizar,
    atualizarTreinadores: () =>
      mutate((key) => noEscopo(key) && key[0] === 'aulas-opcoes' && key[4] === 'treinadores'),
    criar: (body: Api['NovaAula']) =>
      request<{ id: number }>(caminho('/aulas'), { method: 'POST', body }),
    criarSerie: (body: Api['NovaSerieAulas'], chave: string) =>
      request<Api['SerieAulasCriada']>(caminho('/aulas/series'), {
        method: 'POST',
        body,
        idempotencyKey: chave,
      }),
    cancelarSerie: (serieId: number) =>
      request<void>(caminho('/series-aulas/' + serieId + '/proximas'), { method: 'DELETE' }),
    editar: (aulaId: number, body: Api['NovaAula']) =>
      request<Api['Aula']>(caminho('/aulas/' + aulaId), { method: 'PUT', body }),
    cancelarAula: (aulaId: number) =>
      request<Api['Aula']>(caminho('/aulas/' + aulaId), { method: 'DELETE' }),
    reservar: (aulaId: number, alunoId: number, chave: string) =>
      request<{ id: number }>(caminho('/aulas/' + aulaId + '/reservas'), {
        method: 'POST',
        body: { alunoId },
        idempotencyKey: chave,
      }),
    cancelarReserva: (reservaId: number) =>
      request<void>(caminho('/reservas/' + reservaId), { method: 'DELETE' }),
    presenca: (reservaId: number) =>
      request<void>(caminho('/reservas/' + reservaId + '/presenca'), { method: 'PUT' }),
  };
}
