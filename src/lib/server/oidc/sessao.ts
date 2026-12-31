import { createHash } from 'node:crypto';
import { jwtVerify, createRemoteJWKSet } from 'jose';

import {
  json,
  falha,
  igual,
  apagar,
  cifrar,
  cookie,
  COOKIES,
  decifrar,
  aleatorio,
  lerCookie,
  configuracao,
  redirecionar,
  retornoSeguro,
  cadastroFechado,
  origemPermitida,
} from './base';

import type { Config } from './base';

const CLIENTE = 'treinopp-web';
type Fluxo = { state: string; nonce: string; verifier: string; retorno: string; exp: number };
type Sessao = {
  sid: string;
  sub: string;
  nonce: string;
  access: string;
  refresh: string;
  accessExp: number;
  exp: number;
};
type Tokens = {
  access: string;
  refresh: string;
  id?: string;
  accessExp: number;
  exp: number;
  sub: string;
};
type SessaoAberta = { dados: Sessao; cookies: string[] };

function oidc(cfg: Config, endpoint: string) {
  return `${cfg.issuer}/protocol/openid-connect/${endpoint}`;
}

const conjuntos = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
function chaves(cfg: Config) {
  let conjunto = conjuntos.get(cfg.issuer);
  if (!conjunto) {
    conjunto = createRemoteJWKSet(new URL(oidc(cfg, 'certs')), { timeoutDuration: 5000 });
    conjuntos.set(cfg.issuer, conjunto);
  }
  return conjunto;
}

async function verificarTokens(
  raw: unknown,
  cfg: Config,
  nonce: string,
  anterior?: Sessao
): Promise<Tokens> {
  if (!raw || typeof raw !== 'object') throw new Error('Resposta inválida.');
  const t = raw as Record<string, unknown>;
  if (
    typeof t.access_token !== 'string' ||
    typeof t.refresh_token !== 'string' ||
    typeof t.refresh_expires_in !== 'number' ||
    t.refresh_expires_in <= 0 ||
    t.refresh_expires_in > 86400 ||
    (t.id_token !== undefined && typeof t.id_token !== 'string')
  )
    throw new Error('Resposta inválida.');
  const acesso = await jwtVerify(t.access_token, chaves(cfg), {
    issuer: cfg.issuer,
    audience: 'treinopp-api',
    algorithms: ['RS256'],
    requiredClaims: ['exp', 'sub'],
  });
  if (
    acesso.payload.typ !== 'Bearer' ||
    acesso.payload.azp !== CLIENTE ||
    typeof acesso.payload.sub !== 'string' ||
    !acesso.payload.exp ||
    (anterior && acesso.payload.sub !== anterior.sub)
  )
    throw new Error('Identidade inválida.');
  if (!anterior && typeof t.id_token !== 'string') throw new Error('Identidade ausente.');
  if (typeof t.id_token === 'string') {
    const id = await jwtVerify(t.id_token, chaves(cfg), {
      issuer: cfg.issuer,
      audience: CLIENTE,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'sub'],
    });
    if (
      id.payload.typ !== 'ID' ||
      id.payload.sub !== acesso.payload.sub ||
      ((!anterior || id.payload.nonce !== undefined) &&
        (typeof id.payload.nonce !== 'string' || !igual(id.payload.nonce, nonce)))
    )
      throw new Error('Identidade inválida.');
  }
  return {
    access: t.access_token,
    refresh: t.refresh_token,
    id: t.id_token as string | undefined,
    accessExp: acesso.payload.exp * 1000,
    exp: Date.now() + Math.min(t.refresh_expires_in, 86400) * 1000,
    sub: acesso.payload.sub,
  };
}

async function trocar(cfg: Config, params: URLSearchParams) {
  params.set('client_id', CLIENTE);
  const resposta = await fetch(oidc(cfg, 'token'), {
    method: 'POST',
    body: params,
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (!resposta.ok) throw new Error('Falha na autenticação.');
  return resposta.json() as Promise<unknown>;
}

function guardarSessao(s: Sessao, cfg: Config) {
  const idade = (s.exp - Date.now()) / 1000;
  return [cookie(COOKIES.sessao, cifrar(s, 'sessao', cfg), idade, cfg)];
}

// Compartilha a mesma renovação entre pedidos com o mesmo refresh token rotacionável.
const renovacoes = new Map<string, { promessa: Promise<Tokens>; exp: number }>();
async function renovar(s: Sessao, cfg: Config) {
  const agora = Date.now();
  for (const [k, v] of renovacoes) if (v.exp <= agora) renovacoes.delete(k);
  const key = createHash('sha256')
    .update(cfg.issuer + '\0' + s.refresh)
    .digest('hex');
  const existente = renovacoes.get(key);
  if (existente) return existente.promessa;
  if (renovacoes.size >= 128) throw new Error('Renovação indisponível.');
  const promessa = (async () =>
    verificarTokens(
      await trocar(
        cfg,
        new URLSearchParams({ grant_type: 'refresh_token', refresh_token: s.refresh })
      ),
      cfg,
      s.nonce,
      s
    ))();
  renovacoes.set(key, { promessa, exp: agora + 30000 });
  try {
    return await promessa;
  } catch (erro) {
    renovacoes.delete(key);
    throw erro;
  }
}

export async function abrirSessao(
  req: Request,
  cfg: Config,
  forcar = false
): Promise<SessaoAberta | null> {
  const s = decifrar<Sessao>(lerCookie(req, COOKIES.sessao), 'sessao', cfg);
  if (
    !s ||
    !s.sid ||
    !s.sub ||
    !s.access ||
    !s.refresh ||
    !s.nonce ||
    !Number.isFinite(s.exp) ||
    !Number.isFinite(s.accessExp) ||
    s.exp <= Date.now()
  )
    return null;
  if (!forcar && s.accessExp > Date.now() + 30000) return { dados: s, cookies: [] };
  try {
    const t = await renovar(s, cfg);
    const dados: Sessao = {
      ...s,
      access: t.access,
      refresh: t.refresh,
      accessExp: t.accessExp,
      exp: t.exp,
    };
    return { dados, cookies: guardarSessao(dados, cfg) };
  } catch {
    return null;
  }
}

export function login(req: Request) {
  try {
    const cfg = configuracao(),
      url = new URL(req.url);
    const action = url.searchParams.get('action');
    if (action && !['register', 'reset'].includes(action))
      return json(400, 'acao_invalida', 'Ação inválida.');
    if (action && cadastroFechado()) return redirecionar(cfg.painel + '/auth/jwt/sign-in/');
    const fluxo: Fluxo = {
      state: aleatorio(),
      nonce: aleatorio(),
      verifier: aleatorio(),
      retorno: retornoSeguro(url.searchParams.get('returnTo')),
      exp: Date.now() + 600000,
    };
    const destino = new URL(
      action === 'register'
        ? oidc(cfg, 'registrations')
        : action === 'reset'
          ? oidc(cfg, 'forgot-credentials')
          : oidc(cfg, 'auth')
    );
    destino.search = new URLSearchParams({
      client_id: CLIENTE,
      redirect_uri: cfg.painel + '/api/auth/callback/',
      response_type: 'code',
      scope: 'openid profile email',
      state: fluxo.state,
      nonce: fluxo.nonce,
      code_challenge: createHash('sha256').update(fluxo.verifier).digest('base64url'),
      code_challenge_method: 'S256',
    }).toString();
    return redirecionar(destino.href, [
      cookie(COOKIES.fluxo, cifrar(fluxo, 'fluxo', cfg), 600, cfg),
    ]);
  } catch {
    return falha();
  }
}

export async function callback(req: Request) {
  let cfg: Config;
  try {
    cfg = configuracao();
  } catch {
    return falha();
  }
  const erro = () =>
    redirecionar(cfg.painel + '/auth/jwt/sign-in/?erro=1', [apagar(COOKIES.fluxo, cfg)]);
  try {
    const q = new URL(req.url).searchParams;
    const fluxo = decifrar<Fluxo>(lerCookie(req, COOKIES.fluxo), 'fluxo', cfg);
    const state = q.get('state'),
      code = q.get('code');
    if (
      !fluxo ||
      fluxo.exp <= Date.now() ||
      q.getAll('state').length !== 1 ||
      q.getAll('code').length !== 1 ||
      !state ||
      !igual(state, fluxo.state) ||
      !code ||
      code.length > 2048 ||
      q.has('error')
    )
      return erro();
    const t = await verificarTokens(
      await trocar(
        cfg,
        new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          code_verifier: fluxo.verifier,
          redirect_uri: cfg.painel + '/api/auth/callback/',
        })
      ),
      cfg,
      fluxo.nonce
    );
    if (!t.id) return erro();
    const s: Sessao = {
      sid: aleatorio(),
      sub: t.sub,
      nonce: fluxo.nonce,
      access: t.access,
      refresh: t.refresh,
      accessExp: t.accessExp,
      exp: t.exp,
    };
    return redirecionar(cfg.painel + retornoSeguro(fluxo.retorno), [
      apagar(COOKIES.fluxo, cfg),
      ...guardarSessao(s, cfg),
    ]);
  } catch {
    return erro();
  }
}

export async function logout(req: Request) {
  try {
    const cfg = configuracao();
    if (!origemPermitida(req, cfg.painel))
      return json(403, 'origem_invalida', 'Origem não permitida.');
    const s = decifrar<Sessao>(lerCookie(req, COOKIES.sessao), 'sessao', cfg);
    const destino = new URL(oidc(cfg, 'logout'));
    destino.searchParams.set('client_id', CLIENTE);
    destino.searchParams.set('post_logout_redirect_uri', cfg.painel + '/auth/jwt/sign-in/');
    if (s && typeof s.refresh === 'string') {
      // O logout pelo servidor invalida o refresh token. A navegação também encerra o SSO.
      try {
        await fetch(oidc(cfg, 'logout'), {
          method: 'POST',
          body: new URLSearchParams({ client_id: CLIENTE, refresh_token: s.refresh }),
          redirect: 'error',
          cache: 'no-store',
          signal: AbortSignal.timeout(5000),
        });
      } catch {
        // O provedor poderá solicitar confirmação no logout pelo navegador.
      }
    }
    return redirecionar(
      destino.href,
      Object.values(COOKIES).map((nome) => apagar(nome, cfg))
    );
  } catch {
    return falha();
  }
}
