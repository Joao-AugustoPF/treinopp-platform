import { midia } from 'src/lib/server/oidc/ponte';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  return midia(req, (await params).path);
}
