import { connection } from 'next/server';
import { redirect } from 'next/navigation';

import { paths } from 'src/routes/paths';

import { cadastroFechado } from 'src/lib/server/oidc/base';

import { ProviderView } from './provider-views';

import type { ProviderAction } from './provider-views';

async function ProviderPage({ action }: { action: ProviderAction }) {
  await connection();
  const closed = cadastroFechado();
  if (closed && action !== 'login') redirect(paths.auth.jwt.signIn);
  return <ProviderView action={action} closed={closed} />;
}

export function JwtSignInView() {
  return <ProviderPage action="login" />;
}

export function JwtSignUpView() {
  return <ProviderPage action="register" />;
}

export function JwtResetPasswordView() {
  return <ProviderPage action="reset" />;
}

export { JwtSignUpView as JwtVerifyView, JwtResetPasswordView as JwtUpdatePasswordView };
