'use client';

import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { useAuthContext } from '../../hooks';
import { authUrl, safeReturnTo } from '../../session';
import { FormHead } from '../../components/form-head';

type Action = 'login' | 'register' | 'reset';

function ProviderView({ action }: { action: Action }) {
  const { error, checkUserSession } = useAuthContext();
  const [query, setQuery] = useState('');

  useEffect(() => {
    setQuery(window.location.search);
  }, []);

  const params = new URLSearchParams(query);
  const returnTo = safeReturnTo(params.get('returnTo'));
  const suffix = returnTo === '/' ? '' : '?' + new URLSearchParams({ returnTo }).toString();
  const title =
    action === 'login'
      ? 'Entrar na sua conta.'
      : action === 'register'
        ? 'Criar conta'
        : 'Recuperar senha';
  const description =
    action === 'login'
      ? 'Acesse sua conta para continuar no TreinOPP.'
      : action === 'register'
        ? 'Crie sua conta no provedor de acesso para começar.'
        : 'Continue no provedor de acesso para recuperar sua senha.';
  const label =
    action === 'login' ? 'Entrar' : action === 'register' ? 'Criar conta' : 'Recuperar senha';

  return (
    <Stack sx={{ gap: 3, minWidth: 0 }}>
      <FormHead
        title={title}
        description={description}
        sx={{ mb: 0, textAlign: { xs: 'center', md: 'left' } }}
      />
      {params.get('erro') === '1' && (
        <Alert severity="error">Não foi possível concluir o acesso. Tente novamente.</Alert>
      )}
      {params.get('expirada') === '1' && (
        <Alert severity="warning">Sua sessão expirou. Entre novamente.</Alert>
      )}
      {error && (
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
      )}
      <Button
        component="a"
        href={authUrl(action, returnTo)}
        size="large"
        variant="contained"
        fullWidth
      >
        {label}
      </Button>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: { xs: 'center', md: 'flex-start' },
          '& a': { display: 'inline-flex', alignItems: 'center', minHeight: 44 },
        }}
      >
        {action === 'login' ? (
          <>
            <Link component={RouterLink} href={paths.auth.jwt.signUp + suffix} variant="body2">
              Criar uma conta
            </Link>
            <Link
              component={RouterLink}
              href={paths.auth.jwt.resetPassword + suffix}
              variant="body2"
            >
              Esqueceu sua senha?
            </Link>
          </>
        ) : (
          <Link component={RouterLink} href={paths.auth.jwt.signIn + suffix} variant="body2">
            Voltar para entrar
          </Link>
        )}
      </Box>
    </Stack>
  );
}

export function JwtSignInView() {
  return <ProviderView action="login" />;
}
export function JwtSignUpView() {
  return <ProviderView action="register" />;
}
export function JwtResetPasswordView() {
  return <ProviderView action="reset" />;
}
export function JwtUpdatePasswordView() {
  return <ProviderView action="reset" />;
}
export function JwtVerifyView() {
  return <ProviderView action="register" />;
}
