'use client';

import { useEffect } from 'react';

import { useRouter } from 'src/routes/hooks';

import { SplashScreen } from 'src/components/loading-screen';

import { safeReturnTo } from '../session';
import { useAuthContext } from '../hooks';

export function GuestGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { loading, authenticated } = useAuthContext();

  useEffect(() => {
    if (!loading && authenticated) {
      const returnTo = new URLSearchParams(window.location.search).get('returnTo');
      router.replace(safeReturnTo(returnTo));
    }
  }, [loading, authenticated, router]);

  if (loading || authenticated) return <SplashScreen />;
  return <>{children}</>;
}
