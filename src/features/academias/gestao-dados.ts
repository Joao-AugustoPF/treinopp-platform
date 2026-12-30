'use client';

import type { Api } from 'src/lib/treinopp';

import { useState, useEffect, useCallback } from 'react';

import { request, ApiError, academyPath } from 'src/lib/treinopp';

import { useAuthContext } from 'src/auth/hooks';

export function useDadosGestao<T>(path: string | null) {
  const { account, selection } = useAuthContext();
  const key =
    path && account && selection
      ? [account.id, selection.academyId, selection.role, path].join(':')
      : null;
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{ key: string; data?: T; error?: unknown }>({ key: '' });
  const reload = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    if (!key || !path) {
      setState({ key: '' });
      return undefined;
    }
    const controller = new AbortController();
    setState((previous) => (previous.key === key ? { key, data: previous.data } : { key }));
    request<T>(path, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setState({ key, data });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        const semAcesso = error instanceof ApiError && [401, 403, 404].includes(error.status);
        setState((anterior) => ({
          key,
          error,
          data: !semAcesso && anterior.key === key ? anterior.data : undefined,
        }));
      }
    );
    return () => controller.abort();
  }, [key, path, revision]);

  const current = state.key === key ? state : undefined;
  return {
    data: current?.data,
    error: current?.error,
    loading: !!key && !current?.data && !current?.error,
    reload,
  };
}

export function useAcademiaAtual() {
  const { selection } = useAuthContext();
  const id = selection?.academyId;
  const result = useDadosGestao<Api['Academia']>(id ? academyPath(id) : null);
  return { ...result, id, admin: selection?.role === 'OWNER' };
}
