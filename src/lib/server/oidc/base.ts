import { randomBytes, createCipheriv, timingSafeEqual, createDecipheriv } from 'node:crypto';

const LIMITE_COOKIE = 3800;
export const COOKIES = { fluxo: 'treinopp_oidc', sessao: 'treinopp_session', mp: 'treinopp_mp' };
export type Config = {
  issuer: string;
  api: string;
  painel: string;
  chave: Buffer;
  seguro: boolean;
};

export function cadastroFechado() {
  return (process.env.TREINOPP_CADASTRO ?? 'aberto') !== 'aberto';
}

function endereco(valor: string | undefined) {
  if (!valor) throw new Error('Configuração ausente.');
  const url = new URL(valor);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !['http:', 'https:'].includes(url.protocol)
  ) {
    throw new Error('Endereço inválido.');
  }
  return url;
}

function loopback(url: URL) {
  return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
}

export function configuracao(): Config {
  const issuer = endereco(process.env.TREINOPP_ISSUER);
  const api = endereco(process.env.TREINOPP_API_URL);
  const painel = endereco(process.env.TREINOPP_PANEL_URL);
  const urls = [issuer, api, painel];
  if (urls.some((u) => u.protocol === 'http:') && !urls.every(loopback)) {
    throw new Error('HTTP exige ambiente local de desenvolvimento.');
  }
  if (
    api.pathname !== '/' ||
    painel.pathname !== '/' ||
    issuer.pathname === '/' ||
    issuer.pathname.endsWith('/')
  ) {
    throw new Error('Configuração de origem inválida.');
  }
  const base64 = process.env.TREINOPP_SESSION_KEY ?? '';
  const chave = Buffer.from(base64, 'base64');
  if (chave.length !== 32 || chave.toString('base64') !== base64)
    throw new Error('Chave inválida.');
  return {
    issuer: issuer.href,
    api: api.origin,
    painel: painel.origin,
    chave,
    seguro: painel.protocol === 'https:',
  };
}

export function aleatorio() {
  return randomBytes(32).toString('base64url');
}
export function igual(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function temControle(valor: string) {
  return Array.from(valor).some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127);
}

export function retornoSeguro(valor: string | null) {
  if (!valor || valor.length > 2048 || !valor.startsWith('/') || valor.startsWith('//')) return '/';
  try {
    let decodificado = valor;
    for (let n = 0; n < 3; n += 1) {
      if (decodificado.includes('\\') || temControle(decodificado) || decodificado.startsWith('//'))
        return '/';
      const seguinte = decodeURIComponent(decodificado);
      if (seguinte === decodificado) break;
      decodificado = seguinte;
    }
    const url = new URL(valor, 'https://painel.invalid');
    if (url.origin !== 'https://painel.invalid' || /^\/(?:api|auth)(?:\/|$)/i.test(url.pathname))
      return '/';
    return url.pathname + url.search + url.hash;
  } catch {
    return '/';
  }
}

export function caminhoValido(partes: unknown): partes is string[] {
  return (
    Array.isArray(partes) &&
    partes.length > 0 &&
    partes.length <= 20 &&
    partes.every((p) => typeof p === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(p))
  );
}

export function origemPermitida(req: Request, painel: string) {
  return req.headers.get('origin') === painel;
}

export function cifrar(valor: unknown, finalidade: string, cfg: Config) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', cfg.chave, iv);
  cipher.setAAD(Buffer.from('treinopp:' + finalidade));
  const bytes = Buffer.concat([cipher.update(JSON.stringify(valor), 'utf8'), cipher.final()]);
  const selo = Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString('base64url');
  if (selo.length > LIMITE_COOKIE) throw new Error('Sessão excede o limite.');
  return selo;
}

export function decifrar<T>(selo: string | undefined, finalidade: string, cfg: Config): T | null {
  if (!selo || selo.length > LIMITE_COOKIE || !/^[A-Za-z0-9_-]+$/.test(selo)) return null;
  try {
    const bytes = Buffer.from(selo, 'base64url');
    if (bytes.length < 29) return null;
    const cipher = createDecipheriv('aes-256-gcm', cfg.chave, bytes.subarray(0, 12));
    cipher.setAAD(Buffer.from('treinopp:' + finalidade));
    cipher.setAuthTag(bytes.subarray(12, 28));
    return JSON.parse(
      Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8')
    ) as T;
  } catch {
    return null;
  }
}

export function lerCookie(req: Request, nome: string) {
  const valores = (req.headers.get('cookie') ?? '')
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.startsWith(nome + '='));
  return valores.length === 1 ? valores[0].slice(nome.length + 1) : undefined;
}

export function cookie(nome: string, valor: string, idade: number, cfg: Config) {
  return `${nome}=${valor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.max(0, Math.floor(idade))}${cfg.seguro ? '; Secure' : ''}`;
}
export function apagar(nome: string, cfg: Config) {
  return cookie(nome, '', 0, cfg);
}
export function anexar(res: Response, cookies: string[]) {
  for (const c of cookies) res.headers.append('Set-Cookie', c);
  return res;
}
export function json(status: number, code: string, message: string) {
  return Response.json(
    { code, message },
    { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } }
  );
}
export function falha() {
  return json(502, 'servico_indisponivel', 'Não foi possível concluir a operação.');
}
export function semSessao() {
  return json(401, 'nao_autenticado', 'Autenticação necessária.');
}
export function redirecionar(url: string, cookies: string[] = []) {
  return anexar(
    new Response(null, {
      status: 303,
      headers: { Location: url, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
    }),
    cookies
  );
}
