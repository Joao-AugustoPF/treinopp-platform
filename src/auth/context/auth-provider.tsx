'use client';

import { useRef, useMemo, useState, useEffect, useCallback } from 'react';

import { request, ApiError } from 'src/lib/treinopp';
import { PerfilContext } from 'src/features/account/perfil-contexto';
import { useFotoPerfil, usePerfilDaConta } from 'src/features/account/perfil-dados';

import { AuthContext } from './auth-context';
import {
  isAccount,
  sessionUser,
  beginSessionCheck,
  hasMembershipRole,
  failedSessionCheck,
  refreshedSelection,
} from '../session';

import type { Account, UserRole, Selection, SessionState } from '../session';

const selectionKey = 'treinopp:selecao';

function readSelection(): Selection | null {
  try {
    const raw = window.sessionStorage.getItem(selectionKey);
    if (!raw) return null;
    const saved: unknown = JSON.parse(raw);
    if (!saved || typeof saved !== 'object') return null;
    const candidate = saved as Partial<Selection>;
    if (
      typeof candidate.accountId !== 'number' ||
      typeof candidate.academyId !== 'number' ||
      !['OWNER', 'SUPPORT', 'TRAINER', 'USER'].includes(candidate.role ?? '')
    )
      return null;
    return candidate as Selection;
  } catch {
    return null;
  }
}

const initialState: SessionState = {
  account: null,
  selection: null,
  loading: true,
  expired: false,
  error: null,
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState(initialState);
  const perfil = usePerfilDaConta(state.selection);
  const foto = useFotoPerfil(state.selection, perfil.data?.fotoId);
  const controller = useRef<AbortController | null>(null);
  const currentAccount = useRef<Account | null>(null);
  const currentSelection = useRef<Selection | null>(null);

  const checkUserSession = useCallback(async () => {
    controller.current?.abort();
    const next = new AbortController();
    controller.current = next;
    setState(beginSessionCheck);
    try {
      const account = await request<Account>('/me', { signal: next.signal });
      if (!isAccount(account))
        throw new ApiError(502, 'resposta_invalida', 'A sessão retornou dados inválidos.');
      if (next.signal.aborted) return;
      const previousAccount = currentAccount.current;
      const selection = refreshedSelection(
        account,
        previousAccount,
        currentSelection.current,
        readSelection()
      );
      currentAccount.current = account;
      currentSelection.current = selection;
      if (selection) {
        try {
          window.sessionStorage.setItem(selectionKey, JSON.stringify(selection));
        } catch {
          // A sessão continua válida sem persistência da seleção.
        }
      } else if (previousAccount && previousAccount.id !== account.id) {
        try {
          window.sessionStorage.removeItem(selectionKey);
        } catch {
          // A seleção anterior permanece inválida em memória.
        }
      }
      setState({
        account,
        selection,
        loading: false,
        expired: false,
        error: null,
      });
    } catch (error) {
      if (next.signal.aborted) return;
      const unauthorized =
        error instanceof ApiError && (error.status === 401 || error.status === 403);
      if (unauthorized) {
        currentAccount.current = null;
        currentSelection.current = null;
      }
      const failure = error instanceof Error ? error : new Error('Falha ao consultar a sessão.');
      setState((previous) => failedSessionCheck(previous, failure, unauthorized));
    }
  }, []);

  useEffect(() => {
    const expire = () => {
      controller.current?.abort();
      currentAccount.current = null;
      currentSelection.current = null;
      setState({ account: null, selection: null, loading: false, expired: true, error: null });
    };
    const revalidate = () => {
      if (currentAccount.current) void checkUserSession();
    };
    void checkUserSession();
    window.addEventListener('treinopp:expired', expire);
    window.addEventListener('focus', revalidate);
    return () => {
      controller.current?.abort();
      window.removeEventListener('treinopp:expired', expire);
      window.removeEventListener('focus', revalidate);
    };
  }, [checkUserSession]);

  const selectMembership = useCallback((academyId: number, role: UserRole) => {
    const account = currentAccount.current;
    const membership = account?.vinculos.find((item) => item.academiaId === academyId);
    if (!account || !membership || !hasMembershipRole(membership, role)) return false;
    try {
      window.sessionStorage.setItem(
        selectionKey,
        JSON.stringify({ accountId: account.id, academyId, role })
      );
    } catch {
      return false;
    }
    // Recarrega também os consumidores antigos que mantêm cache fora do React Query.
    window.location.assign('/');
    return true;
  }, []);

  const finishMembershipChange = useCallback((createdAcademyId?: number) => {
    if (createdAcademyId && currentAccount.current) {
      try {
        window.sessionStorage.setItem(
          selectionKey,
          JSON.stringify({
            accountId: currentAccount.current.id,
            academyId: createdAcademyId,
            role: 'OWNER',
          })
        );
      } catch {
        // A seleção será refeita a partir dos vínculos retornados por /me.
      }
    }
    window.location.assign('/');
  }, []);

  const value = useMemo(() => {
    const session = state.account
      ? sessionUser(state.account, state.selection, perfil.data, foto.url)
      : null;
    return {
      user: session?.user ?? null,
      account: state.account,
      membership: session?.membership ?? null,
      selection: session?.selection ?? null,
      loading: state.loading,
      authenticated: !!state.account,
      unauthenticated: !state.account && !state.loading,
      expired: state.expired,
      error: state.error,
      checkUserSession,
      selectMembership,
      finishMembershipChange,
    };
  }, [state, perfil.data, foto.url, checkUserSession, selectMembership, finishMembershipChange]);

  return (
    <AuthContext.Provider value={value}>
      <PerfilContext.Provider value={perfil}>{children}</PerfilContext.Provider>
    </AuthContext.Provider>
  );
}
