import { ponte } from 'src/lib/server/oidc/ponte';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Contexto = { params: Promise<{ path: string[] }> };
async function encaminhar(req: Request, { params }: Contexto) {
  return ponte(req, (await params).path);
}

export {
  encaminhar as GET,
  encaminhar as PUT,
  encaminhar as POST,
  encaminhar as PATCH,
  encaminhar as DELETE,
};
