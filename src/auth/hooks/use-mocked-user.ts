'use client';

import { useAuthContext } from './use-auth-context';

// Compatibilidade com consumidores antigos do painel.
export function useMockedUser() {
  const { user } = useAuthContext();
  if (!user) throw new Error('A sessão é necessária para acessar este perfil.');
  return { user };
}
