'use client';

import { Client, Account, Teams } from 'appwrite';
import { useSetState } from 'minimal-shared/hooks';
import { useMemo, useEffect, useCallback } from 'react';

import axios, { endpoints } from 'src/lib/axios';

import { setSession } from './utils';
import { JWT_STORAGE_KEY } from './constant';
import { AuthContext } from '../auth-context';

import type { AuthState } from '../../types';

// ----------------------------------------------------------------------

const client = new Client()
  .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT!)
  .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID!);

const account = new Account(client);
const teams = new Teams(client);

/**
 * NOTE:
 * We only build demo at basic level.
 * Customer will need to do some extra handling yourself if you want to extend the logic and other features...
 */

type Props = {
  children: React.ReactNode;
};

export function AuthProvider({ children }: Props) {
  const { state, setState } = useSetState<AuthState>({ user: null, loading: true });

  // Função para verificar se o usuário tem permissões adequadas
  const checkUserPermissions = useCallback(async (userId: string): Promise<boolean> => {
    try {
      // Obter todos os teams do usuário
      const { teams: userTeams } = await teams.list();

      // Verificar roles em cada team onde o usuário é membro
      for (const team of userTeams) {
        try {
          const { memberships } = await teams.listMemberships(team.$id);
          const userMembership = memberships.find((membership) => membership.userId === userId);

          if (userMembership && userMembership.roles && userMembership.roles.length > 0) {
            // Mapear roles do Appwrite para o sistema
            const mapAppwriteRole = (appwriteRole: string): string => {
              const role = appwriteRole.toLowerCase();
              switch (role) {
                case 'owner':
                  return 'OWNER';
                case 'admin':
                  return 'OWNER';
                case 'trainer':
                  return 'TRAINER';
                case 'support':
                  return 'SUPPORT';
                case 'member':
                  return 'MEMBER';
                default:
                  return appwriteRole.toUpperCase();
              }
            };

            const userRoles = userMembership.roles.map(mapAppwriteRole);

            // Se o usuário tem pelo menos uma role diferente de MEMBER, permitir acesso
            const hasHigherRole = userRoles.some((role) => role !== 'MEMBER');
            if (hasHigherRole) {
              console.log(`User has valid permissions in team ${team.name}:`, userRoles);
              return true;
            }
          }
        } catch (error) {
          console.log(`Error checking team ${team.$id}:`, error);
          // Continue verificando outros teams
        }
      }

      // Se chegou aqui, o usuário só tem role MEMBER ou não tem teams
      console.log('User has insufficient permissions - only MEMBER role or no teams');
      return false;
    } catch (error) {
      console.error('Error checking user permissions:', error);
      return false;
    }
  }, []);

  const checkUserSession = useCallback(async () => {
    try {
      let accessToken = sessionStorage.getItem(JWT_STORAGE_KEY);

      // Check for active session in Appwrite
      const session = await account.getSession('current');

      if (session) {
        // If we have a session but no access token, create a new one
        if (!accessToken) {
          const jwt = await account.createJWT();
          accessToken = jwt.jwt;
          sessionStorage.setItem(JWT_STORAGE_KEY, accessToken);
        }

        setSession(accessToken);

        const res = await axios.get(endpoints.auth.me);

        const { user, profile } = res.data;

        // Verificar se o usuário tem permissões adequadas
        const hasValidPermissions = await checkUserPermissions(user.$id);

        if (!hasValidPermissions) {
          console.warn('User has insufficient permissions (only MEMBER role)');
          // Limpar sessão e negar acesso
          sessionStorage.removeItem(JWT_STORAGE_KEY);
          await account.deleteSession('current');
          setState({ user: null, loading: false });

          // Redirecionar para a página de permissões insuficientes
          if (typeof window !== 'undefined') {
            window.location.href = '/insufficient-permissions';
          }
          return;
        }

        setState({ user: { ...user, accessToken, profile }, loading: false });
      } else {
        // Clear session storage if no active session
        sessionStorage.removeItem(JWT_STORAGE_KEY);
        setState({ user: null, loading: false });
      }
    } catch (error) {
      console.error('Error checking session:', error);
      sessionStorage.removeItem(JWT_STORAGE_KEY);
      setState({ user: null, loading: false });
    }
  }, [setState, checkUserPermissions]);

  useEffect(() => {
    checkUserSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----------------------------------------------------------------------

  const checkAuthenticated = state.user ? 'authenticated' : 'unauthenticated';

  const status = state.loading ? 'loading' : checkAuthenticated;

  const memoizedValue = useMemo(
    () => ({
      user: state.user ? { ...state.user, role: state.user?.role ?? 'admin' } : null,
      checkUserSession,
      loading: status === 'loading',
      authenticated: status === 'authenticated',
      unauthenticated: status === 'unauthenticated',
    }),
    [checkUserSession, state.user, status]
  );

  return <AuthContext.Provider value={memoizedValue}>{children}</AuthContext.Provider>;
}
