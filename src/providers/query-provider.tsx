'use client';

import { SWRConfig } from 'swr';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { useAuthContext } from 'src/auth/hooks';

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const { user, membership } = useAuthContext();
  const scope = user
    ? [
        user.id,
        user.profile.tenantId,
        user.profile.role,
        membership?.papeis.slice().sort().join(','),
        membership?.alunoId,
        membership?.treinadorId,
      ].join(':')
    : 'guest';
  return <ScopedQueryProvider key={scope}>{children}</ScopedQueryProvider>;
}

function ScopedQueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000, // 1 minute
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <SWRConfig value={{ provider: () => new Map() }}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </SWRConfig>
  );
}
