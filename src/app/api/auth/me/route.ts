import { ponte } from 'src/lib/server/oidc/ponte';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export function GET(req: Request) {
  return ponte(req, ['me']);
}
