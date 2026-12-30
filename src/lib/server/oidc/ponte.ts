import { abrirSessao } from './sessao';
import {
  json,
  falha,
  igual,
  anexar,
  apagar,
  cifrar,
  cookie,
  COOKIES,
  decifrar,
  lerCookie,
  semSessao,
  temControle,
  configuracao,
  redirecionar,
  caminhoValido,
  origemPermitida,
} from './base';

import type { Config } from './base';

type TentativaMP = { sid: string; academia: string; state: string; exp: number };
const LIMITE_CORPO = 50 * 1024 * 1024;

async function corpo(
  req: Request
): Promise<{ bytes?: Uint8Array<ArrayBuffer>; tipo?: string } | Response> {
  const tamanho = req.headers.get('content-length');
  if (tamanho && (!/^\d+$/.test(tamanho) || Number(tamanho) > LIMITE_CORPO)) {
    return json(413, 'corpo_muito_grande', 'O arquivo excede o limite permitido.');
  }
  if (req.headers.has('content-encoding') && req.headers.get('content-encoding') !== 'identity') {
    return json(415, 'tipo_invalido', 'Tipo de conteúdo inválido.');
  }
  if (!req.body) return {};
  const tipo = (req.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  const leitor = req.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      total += value.byteLength;
      if (total > LIMITE_CORPO) {
        await leitor.cancel();
        return json(413, 'corpo_muito_grande', 'O arquivo excede o limite permitido.');
      }
      partes.push(value);
    }
    if (!total) return {};
    if (
      ![
        'application/json',
        'image/jpeg',
        'image/png',
        'image/webp',
        'video/mp4',
        'application/octet-stream',
      ].includes(tipo)
    ) {
      return json(415, 'tipo_invalido', 'Tipo de conteúdo inválido.');
    }
    const bytes = new Uint8Array(total);
    let posicao = 0;
    for (const parte of partes) {
      bytes.set(parte, posicao);
      posicao += parte.byteLength;
    }
    if (tipo === 'application/json') {
      try {
        JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      } catch {
        return json(400, 'json_invalido', 'JSON inválido.');
      }
    }
    return { bytes, tipo };
  } catch {
    return json(400, 'corpo_invalido', 'Não foi possível ler o conteúdo.');
  }
}

function respostaApi(res: Response): Promise<Response> | Response {
  if (res.status >= 300 && res.status < 400) return falha();
  if (res.status === 204)
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  if (res.status >= 500)
    return json(res.status, 'servico_indisponivel', 'Serviço indisponível. Tente novamente.');
  if (!res.headers.get('content-type')?.toLowerCase().includes('application/json')) return falha();
  return (async () => {
    try {
      const dados: unknown = await res.json();
      if (!res.ok) {
        const erro = dados && typeof dados === 'object' ? (dados as Record<string, unknown>) : {};
        const code =
          typeof erro.code === 'string' && /^[a-z0-9_]{1,64}$/.test(erro.code)
            ? erro.code
            : 'erro_http';
        const message =
          typeof erro.message === 'string' &&
          erro.message.length <= 240 &&
          !temControle(erro.message)
            ? erro.message
            : 'Não foi possível concluir a operação.';
        return json(res.status, code, message);
      }
      return Response.json(dados, {
        status: res.status,
        headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
      });
    } catch {
      return falha();
    }
  })();
}

function tentativaMp(partes: string[], metodo: string) {
  return (
    metodo === 'POST' &&
    partes.length === 4 &&
    partes[0] === 'academias' &&
    /^[1-9]\d*$/.test(partes[1]) &&
    partes[2] === 'mercadopago' &&
    partes[3] === 'conectar'
  );
}

export async function ponte(req: Request, partes: unknown) {
  let cfg: Config;
  try {
    cfg = configuracao();
  } catch {
    return falha();
  }
  const metodo = req.method;
  if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(metodo))
    return json(405, 'metodo_invalido', 'Método não permitido.');
  if (!caminhoValido(partes)) return json(400, 'rota_invalida', 'Rota inválida.');
  if (
    partes.length === 4 &&
    partes[0] === 'academias' &&
    partes[2] === 'mercadopago' &&
    partes[3] === 'callback'
  ) {
    return json(404, 'nao_encontrado', 'Rota não encontrada.');
  }
  if (metodo !== 'GET' && !origemPermitida(req, cfg.painel))
    return json(403, 'origem_invalida', 'Origem não permitida.');
  const url = new URL(req.url);
  if (url.search.length > 8192) return json(400, 'consulta_invalida', 'Consulta inválida.');
  const s = await abrirSessao(req, cfg);
  if (!s) return semSessao();
  const headers = new Headers({ Accept: 'application/json' });
  const idempotencia = req.headers.get('idempotency-key');
  if (idempotencia !== null) {
    if (!/^[\x21-\x7e]{1,128}$/.test(idempotencia))
      return json(400, 'chave_invalida', 'Chave inválida.');
    headers.set('Idempotency-Key', idempotencia);
  }
  const input = metodo === 'GET' ? {} : await corpo(req);
  if (input instanceof Response) return anexar(input, s.cookies);
  if (input.tipo) headers.set('Content-Type', input.tipo);
  const destino = cfg.api + '/v1/' + partes.join('/') + url.search;
  const integraProvedor =
    partes[0] === 'academias' &&
    (['ia', 'fiscal', 'whatsapp'].includes(partes[2]) ||
      (partes[2] === 'assinaturas' && partes[4] === 'recorrencia'));
  const enviar = (access: string) => {
    headers.set('Authorization', 'Bearer ' + access);
    return fetch(destino, {
      method: metodo,
      headers,
      body: input.bytes,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(integraProvedor ? 50000 : 15000),
    });
  };
  try {
    let atual = s;
    let res = await enviar(atual.dados.access);
    if (res.status === 401) {
      const renovada = await abrirSessao(req, cfg, true);
      if (!renovada) return anexar(semSessao(), [apagar(COOKIES.sessao, cfg)]);
      atual = renovada;
      res = await enviar(atual.dados.access);
    }
    if (tentativaMp(partes, metodo) && res.ok) {
      const resposta: unknown = await res.json();
      const link =
        resposta && typeof resposta === 'object'
          ? (resposta as Record<string, unknown>).url
          : undefined;
      if (typeof link !== 'string') return anexar(falha(), atual.cookies);
      const autorizacao = new URL(link);
      const state = autorizacao.searchParams.get('state');
      if (
        autorizacao.origin !== 'https://auth.mercadopago.com' ||
        autorizacao.pathname !== '/authorization' ||
        !state ||
        !/^[A-Za-z0-9_-]{43}$/.test(state) ||
        autorizacao.searchParams.getAll('state').length !== 1
      ) {
        return anexar(falha(), atual.cookies);
      }
      const tentativa: TentativaMP = {
        sid: atual.dados.sid,
        academia: partes[1],
        state,
        exp: Date.now() + 600000,
      };
      return anexar(Response.json({ url: link }, { headers: { 'Cache-Control': 'no-store' } }), [
        ...atual.cookies,
        cookie(COOKIES.mp, cifrar(tentativa, 'mercadopago', cfg), 600, cfg),
      ]);
    }
    return anexar(await respostaApi(res), atual.cookies);
  } catch {
    return anexar(falha(), s.cookies);
  }
}

export async function retornoMercadoPago(req: Request) {
  let cfg: Config;
  try {
    cfg = configuracao();
  } catch {
    return falha();
  }
  const destino = (estado: string, cookies: string[] = []) =>
    redirecionar(cfg.painel + '/financeiro/?mercadopago=' + estado, [
      apagar(COOKIES.mp, cfg),
      ...cookies,
    ]);
  try {
    const q = new URL(req.url).searchParams;
    const state = q.get('state'),
      code = q.get('code');
    const tentativa = decifrar<TentativaMP>(lerCookie(req, COOKIES.mp), 'mercadopago', cfg);
    if (
      !tentativa ||
      tentativa.exp <= Date.now() ||
      !/^[1-9]\d*$/.test(tentativa.academia) ||
      q.has('error') ||
      q.getAll('state').length !== 1 ||
      q.getAll('code').length !== 1 ||
      !state ||
      !igual(state, tentativa.state) ||
      !code ||
      code.length > 1024
    )
      return destino('erro');
    const sessao = await abrirSessao(req, cfg);
    if (!sessao || sessao.dados.sid !== tentativa.sid) return destino('erro');
    const enviar = (access: string) =>
      fetch(`${cfg.api}/v1/academias/${tentativa.academia}/mercadopago/callback`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + access,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ code, state }),
        redirect: 'manual',
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
    let atual = sessao;
    let res = await enviar(atual.dados.access);
    if (res.status === 401) {
      const renovada = await abrirSessao(req, cfg, true);
      if (!renovada) return destino('erro');
      atual = renovada;
      res = await enviar(atual.dados.access);
    }
    return destino(res.status === 204 ? 'conectado' : 'erro', atual.cookies);
  } catch {
    return destino('erro');
  }
}

export async function midia(req: Request, partes: unknown) {
  let cfg: Config;
  try {
    cfg = configuracao();
  } catch {
    return falha();
  }
  if (req.method !== 'GET' || !caminhoValido(partes))
    return json(400, 'rota_invalida', 'Rota inválida.');
  const url = new URL(req.url);
  if (url.search.length > 8192) return json(400, 'consulta_invalida', 'Consulta inválida.');
  const headers = new Headers();
  const range = req.headers.get('range');
  if (range) {
    if (!/^bytes=(?:\d+-\d*|-\d+)$/.test(range) || range.length > 64)
      return json(416, 'intervalo_invalido', 'Intervalo inválido.');
    headers.set('Range', range);
  }
  try {
    const res = await fetch(cfg.api + '/midia/' + partes.join('/') + url.search, {
      headers,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(30000),
    });
    if (![200, 206, 416].includes(res.status))
      return json(404, 'nao_encontrado', 'Mídia não encontrada.');
    const tipo = res.headers.get('content-type')?.split(';')[0].toLowerCase();
    if (
      res.status !== 416 &&
      !['image/jpeg', 'image/png', 'image/webp', 'video/mp4'].includes(tipo ?? '')
    )
      return falha();
    const saida = new Headers({
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });
    for (const nome of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
      const valor = res.headers.get(nome);
      if (valor) saida.set(nome, valor);
    }
    return new Response(res.body, { status: res.status, headers: saida });
  } catch {
    return falha();
  }
}
