'use client';

import { useEffect } from 'react';

import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';

import { paths } from 'src/routes/paths';
import { useRouter, usePathname } from 'src/routes/hooks';

import { SplashScreen } from 'src/components/loading-screen';

import { safeReturnTo } from '../session';
import { useAuthContext } from '../hooks';

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { authenticated, loading, expired, error, checkUserSession } = useAuthContext();

  useEffect(() => {
    if (loading || authenticated || error) return;
    const returnTo = safeReturnTo(pathname + window.location.search);
    const params = new URLSearchParams({ returnTo });
    if (expired) params.set('expirada', '1');
    router.replace(paths.auth.jwt.signIn + '?' + params.toString());
  }, [authenticated, loading, error, expired, pathname, router]);

  if (loading) return <SplashScreen />;
  if (error && !authenticated) {
    return (
      <Box sx={{ maxWidth: 480, mx: 'auto', p: 3 }}>
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={() => void checkUserSession()}>
              Tentar novamente
            </Button>
          }
        >
          {error.message}
        </Alert>
      </Box>
    );
  }
  if (!authenticated) return <SplashScreen />;

  return (
    <>
      {error && (
        <Box sx={{ px: 2, pt: 1 }}>
          <Alert
            severity="warning"
            action={
              <Button color="inherit" onClick={() => void checkUserSession()}>
                Tentar novamente
              </Button>
            }
          >
            Não foi possível verificar a sessão. {error.message}
          </Alert>
        </Box>
      )}
      {children}
    </>
  );
}
