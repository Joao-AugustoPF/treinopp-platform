import { json, falha, configuracao, origemPermitida } from 'src/lib/server/oidc/base';

export async function POST(req: Request) {
  try {
    const cfg = configuracao();
    if (!origemPermitida(req, cfg.painel))
      return json(403, 'origem_invalida', 'Origem não permitida.');
    if (req.headers.get('content-type')?.split(';')[0] !== 'application/json')
      return json(415, 'tipo_invalido', 'Tipo de conteúdo inválido.');
    const res = await fetch(cfg.api + '/triagem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: req.body,
      duplex: 'half',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    } as RequestInit);
    if (!res.headers.get('content-type')?.startsWith('application/json')) return falha();
    return new Response(res.body, {
      status: res.status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return falha();
  }
}
