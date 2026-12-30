import { login } from 'src/lib/server/oidc/sessao';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export function GET(req: Request) {
  const url = new URL(req.url);
  url.searchParams.set('action', 'register');
  return login(new Request(url));
}
